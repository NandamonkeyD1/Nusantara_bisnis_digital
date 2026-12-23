//! Varian responsif untuk gambar unggahan tenant.
//!
//! Unggahan disimpan apa adanya (≤5 MB), lalu varian lebar 480/800/1200
//! dibuat di samping berkas asli dengan nama `{stem}-w{lebar}.{ext}`.
//! Renderer hanya memancarkan `srcset` untuk varian yang benar-benar
//! ada di disk, sehingga halaman tetap benar sebelum backfill berjalan
//! dan sesudahnya. JPEG tetap JPEG, PNG tetap PNG (alfa utuh), WebP
//! menjadi JPEG kecuali beralfa (menjadi PNG).

use std::collections::HashMap;
use std::io::Cursor;
use std::path::{Component, Path, PathBuf};
use std::sync::{Mutex, OnceLock};

use image::codecs::jpeg::JpegEncoder;
use image::imageops::FilterType;
use image::{DynamicImage, GenericImageView, ImageDecoder, ImageEncoder, ImageReader, Limits};

pub const VARIANT_WIDTHS: [u32; 3] = [480, 800, 1200];

fn safe_relative(path: &str) -> Option<&Path> {
    let path = Path::new(path);
    if path.as_os_str().is_empty() || path.to_string_lossy().contains('\\') {
        return None;
    }
    if path
        .components()
        .all(|component| matches!(component, Component::Normal(_)))
    {
        Some(path)
    } else {
        None
    }
}

fn public_root() -> PathBuf {
    laravel::config().app.storage_path("app/public")
}

fn public_path(relative: &str) -> Option<PathBuf> {
    safe_relative(relative).map(|path| public_root().join(path))
}

fn extension(relative: &str) -> Option<String> {
    Path::new(relative)
        .extension()
        .and_then(|ext| ext.to_str())
        .map(|ext| ext.to_lowercase())
}

fn supported(relative: &str) -> bool {
    matches!(extension(relative).as_deref(), Some("jpg" | "jpeg" | "png" | "webp"))
}

fn is_variant_path(relative: &str) -> bool {
    let Some(stem) = Path::new(relative).file_stem().and_then(|stem| stem.to_str()) else {
        return false;
    };
    let Some((_, width)) = stem.rsplit_once("-w") else {
        return false;
    };
    !width.is_empty() && width.chars().all(|ch| ch.is_ascii_digit())
}

fn variant_candidates(relative: &str, width: u32) -> Vec<String> {
    let path = Path::new(relative);
    let Some(stem) = path.file_stem().and_then(|stem| stem.to_str()) else {
        return Vec::new();
    };
    let parent = path
        .parent()
        .map(|parent| parent.to_string_lossy().replace('\\', "/"))
        .unwrap_or_default();
    let prefix = if parent.is_empty() {
        String::new()
    } else {
        format!("{parent}/")
    };
    let extensions: &[&str] = match extension(relative).as_deref() {
        Some("jpg" | "jpeg") => &["jpg"],
        Some("png") => &["png"],
        Some("webp") => &["jpg", "png"],
        _ => &[],
    };
    extensions
        .iter()
        .map(|ext| format!("{prefix}{stem}-w{width}.{ext}"))
        .collect()
}

fn existing_variant(relative: &str, width: u32) -> Option<String> {
    variant_candidates(relative, width)
        .into_iter()
        .find(|candidate| {
            public_path(candidate)
                .map(|path| path.is_file())
                .unwrap_or(false)
        })
}

fn dimensions_cache() -> &'static Mutex<HashMap<String, Option<(u32, u32)>>> {
    static CACHE: OnceLock<Mutex<HashMap<String, Option<(u32, u32)>>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

/// Dimensi terorientasi: foto ponsel ber-EXIF orientation 6/8
/// ditampilkan browser terputar, jadi width/height harus mengikuti
/// orientasi tampil, bukan piksel mentah.
fn oriented_dimensions(path: &Path) -> Option<(u32, u32)> {
    let mut decoder = ImageReader::open(path)
        .ok()?
        .with_guessed_format()
        .ok()?
        .into_decoder()
        .ok()?;
    let (width, height) = decoder.dimensions();
    let orientation = decoder.orientation().unwrap_or(image::metadata::Orientation::NoTransforms);
    Some(match orientation {
        image::metadata::Orientation::Rotate90
        | image::metadata::Orientation::Rotate270
        | image::metadata::Orientation::Rotate90FlipH
        | image::metadata::Orientation::Rotate270FlipH => (height, width),
        _ => (width, height),
    })
}

pub fn dimensions(relative: &str) -> Option<(u32, u32)> {
    if let Ok(cache) = dimensions_cache().lock() {
        if let Some(cached) = cache.get(relative) {
            return *cached;
        }
    }
    let measured = public_path(relative).and_then(|path| oriented_dimensions(&path));
    if let Ok(mut cache) = dimensions_cache().lock() {
        // Cache dibatasi: unggahan baru selalu path baru, jadi entri
        // lama tidak pernah dipakai ulang; kosongkan saat penuh.
        if cache.len() >= 512 {
            cache.clear();
        }
        cache.insert(relative.to_owned(), measured);
    }
    measured
}

fn escape_attr(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('"', "&quot;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

fn srcset_entries(relative: &str) -> Vec<(u32, String)> {
    let mut entries: Vec<(u32, String)> = VARIANT_WIDTHS
        .iter()
        .filter_map(|width| existing_variant(relative, *width).map(|variant| (*width, variant)))
        .collect();
    if let Some((width, _)) = dimensions(relative) {
        if !entries.iter().any(|(entry_width, _)| *entry_width == width) {
            entries.push((width, relative.to_owned()));
        }
    }
    entries.sort_by_key(|(width, _)| *width);
    entries
}

fn srcset_value(relative: &str) -> Option<String> {
    let entries = srcset_entries(relative);
    if entries.len() < 2 {
        return None;
    }
    Some(
        entries
            .iter()
            .map(|(width, path)| format!("/storage/{} {width}w", escape_attr(path)))
            .collect::<Vec<_>>()
            .join(", "),
    )
}

/// Atribut `srcset`/`sizes`/`width`/`height` siap sisip sesudah `src`.
/// Kosong bila dimensi tidak terbaca; hanya dimensi bila belum ada
/// varian (mis. sebelum backfill).
pub fn responsive_attrs(relative: &str, sizes: &str) -> String {
    let mut attrs = String::new();
    if let Some(srcset) = srcset_value(relative) {
        attrs.push_str(&format!(
            " srcset=\"{srcset}\" sizes=\"{}\"",
            escape_attr(sizes)
        ));
    }
    if let Some((width, height)) = dimensions(relative) {
        attrs.push_str(&format!(" width=\"{width}\" height=\"{height}\""));
    }
    attrs
}

/// Atribut `imagesrcset`/`imagesizes` untuk `<link rel="preload">`
/// gambar LCP, agar pramuat mengambil varian yang sama dengan <img>.
pub fn preload_attrs(relative: &str, sizes: &str) -> String {
    match srcset_value(relative) {
        Some(srcset) => format!(
            " imagesrcset=\"{srcset}\" imagesizes=\"{}\"",
            escape_attr(sizes)
        ),
        None => String::new(),
    }
}

/// Decode dengan batas alokasi dan orientasi EXIF diterapkan ke
/// piksel: varian hasil re-encode kehilangan EXIF, jadi tanpa ini
/// foto ponsel tampil menyamping begitu browser memilih varian.
fn decode_oriented(path: &Path) -> Result<DynamicImage, String> {
    let reader = ImageReader::open(path)
        .map_err(|error| error.to_string())?
        .with_guessed_format()
        .map_err(|error| error.to_string())?;
    let mut decoder = reader.into_decoder().map_err(|error| error.to_string())?;
    let mut limits = Limits::default();
    limits.max_image_width = Some(12_000);
    limits.max_image_height = Some(12_000);
    limits.max_alloc = Some(256 * 1024 * 1024);
    decoder.set_limits(limits).map_err(|error| error.to_string())?;
    let orientation = decoder
        .orientation()
        .unwrap_or(image::metadata::Orientation::NoTransforms);
    let mut decoded = DynamicImage::from_decoder(decoder).map_err(|error| error.to_string())?;
    decoded.apply_orientation(orientation);
    Ok(decoded)
}

fn encode_variant(image: &DynamicImage, extension: &str) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    match extension {
        "jpg" => {
            let rgb = image.to_rgb8();
            JpegEncoder::new_with_quality(Cursor::new(&mut bytes), 82)
                .encode_image(&rgb)
                .map_err(|error| error.to_string())?;
        }
        _ => {
            image
                .write_to(&mut Cursor::new(&mut bytes), image::ImageFormat::Png)
                .map_err(|error| error.to_string())?;
        }
    }
    Ok(bytes)
}

/// Buat varian yang belum ada untuk satu berkas. Idempoten: varian
/// yang sudah ada dilewati. Mengembalikan jumlah varian baru.
pub fn generate_variants(relative: &str) -> Result<usize, String> {
    if !supported(relative) || is_variant_path(relative) {
        return Ok(0);
    }
    let Some(original) = public_path(relative) else {
        return Err(format!("path tidak aman: {relative}"));
    };
    if !original.is_file() {
        return Err(format!("berkas tidak ditemukan: {relative}"));
    }
    // Cek kebutuhan dulu dari header (tanpa decode penuh): backfill
    // berulang tidak men-decode ulang gambar yang variannya lengkap,
    // dan gambar kecil tidak menunggu decode percuma.
    let (original_width, original_height) = oriented_dimensions(&original)
        .ok_or_else(|| format!("dimensi tidak terbaca: {relative}"))?;
    let pixels = u64::from(original_width) * u64::from(original_height);
    if pixels > 60_000_000 {
        return Err(format!("gambar terlalu besar untuk divarian: {relative}"));
    }
    let needed: Vec<u32> = VARIANT_WIDTHS
        .iter()
        .copied()
        .filter(|width| *width < original_width && existing_variant(relative, *width).is_none())
        .collect();
    if needed.is_empty() {
        return Ok(0);
    }

    let decoded = decode_oriented(&original)?;
    let (original_width, original_height) = decoded.dimensions();
    let extension = match extension(relative).as_deref() {
        Some("jpg" | "jpeg") => "jpg",
        Some("png") => "png",
        _ if decoded.color().has_alpha() => "png",
        _ => "jpg",
    };

    static TMP_COUNTER: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
    let mut created = 0;
    for width in needed {
        let Some(variant) = variant_candidates(relative, width)
            .into_iter()
            .find(|candidate| candidate.ends_with(extension))
        else {
            continue;
        };
        let Some(destination) = public_path(&variant) else {
            continue;
        };
        if destination.is_file() {
            continue;
        }
        let height = ((u64::from(original_height) * u64::from(width)) / u64::from(original_width)).max(1) as u32;
        let resized = decoded.resize(width, height, FilterType::Triangle);
        let bytes = encode_variant(&resized, extension)?;
        let unique = TMP_COUNTER.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
        let temporary = destination.with_extension(format!(
            "{extension}.tmp-{}-{unique}",
            std::process::id()
        ));
        std::fs::write(&temporary, bytes).map_err(|error| error.to_string())?;
        std::fs::rename(&temporary, &destination).map_err(|error| error.to_string())?;
        created += 1;
    }
    Ok(created)
}

/// Jalankan pembuatan varian di latar belakang utas blokir; kegagalan
/// dicatat tetapi tidak menggagalkan unggahan (varian menyusul lewat
/// backfill).
pub async fn generate_variants_best_effort(relative: &str) {
    let owned = relative.to_owned();
    match laravel::task::spawn_blocking(move || generate_variants(&owned)).await {
        Ok(Ok(_)) => {}
        Ok(Err(error)) => tracing::warn!(path = relative, %error, "varian gambar gagal dibuat"),
        Err(error) => tracing::warn!(path = relative, %error, "varian gambar gagal dibuat"),
    }
}

/// Hapus varian milik satu berkas (dipakai saat berkas diganti/dihapus).
pub async fn delete_variants_best_effort(relative: &str) {
    let owned = relative.to_owned();
    let _ = laravel::task::spawn_blocking(move || {
        for width in VARIANT_WIDTHS {
            for candidate in variant_candidates(&owned, width) {
                if let Some(path) = public_path(&candidate) {
                    let _ = std::fs::remove_file(path);
                }
            }
        }
    })
    .await;
}

pub struct BackfillReport {
    pub scanned: usize,
    pub created: usize,
    pub errors: Vec<String>,
}

/// Pindai seluruh disk publik dan buat varian yang belum ada.
pub fn backfill_all() -> BackfillReport {
    let root = public_root();
    let mut stack = vec![root.clone()];
    let mut files = Vec::new();
    while let Some(dir) = stack.pop() {
        let Ok(entries) = std::fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            // Jangan ikuti symlink: varian hanya ditulis di dalam
            // akar publik yang nyata.
            let Ok(file_type) = entry.file_type() else {
                continue;
            };
            if file_type.is_symlink() {
                continue;
            }
            let path = entry.path();
            if file_type.is_dir() {
                stack.push(path);
            } else if let Ok(relative) = path.strip_prefix(&root) {
                files.push(relative.to_string_lossy().replace('\\', "/"));
            }
        }
    }

    let mut report = BackfillReport {
        scanned: 0,
        created: 0,
        errors: Vec::new(),
    };
    for relative in files {
        if !supported(&relative) || is_variant_path(&relative) {
            continue;
        }
        report.scanned += 1;
        match generate_variants(&relative) {
            Ok(created) => report.created += created,
            Err(error) => report.errors.push(format!("{relative}: {error}")),
        }
    }
    report
}

#[cfg(test)]
mod tests {
    use super::*;

    fn jpeg_with_exif_orientation(width: u32, height: u32, orientation: u16) -> Vec<u8> {
        let image = image::RgbImage::from_pixel(width, height, image::Rgb([200, 40, 40]));
        let mut jpeg = Vec::new();
        JpegEncoder::new_with_quality(Cursor::new(&mut jpeg), 85)
            .encode_image(&image)
            .expect("encode fixture");
        // Sisipkan segmen APP1 EXIF sesudah SOI (FFD8).
        let mut tiff = Vec::new();
        tiff.extend_from_slice(b"II*\0");
        tiff.extend_from_slice(&8u32.to_le_bytes());
        tiff.extend_from_slice(&1u16.to_le_bytes());
        tiff.extend_from_slice(&0x0112u16.to_le_bytes());
        tiff.extend_from_slice(&3u16.to_le_bytes());
        tiff.extend_from_slice(&1u32.to_le_bytes());
        tiff.extend_from_slice(&orientation.to_le_bytes());
        tiff.extend_from_slice(&0u16.to_le_bytes());
        tiff.extend_from_slice(&0u32.to_le_bytes());
        let mut app1 = Vec::new();
        app1.extend_from_slice(b"Exif\0\0");
        app1.extend_from_slice(&tiff);
        let segment_len = (app1.len() + 2) as u16;
        let mut out = Vec::new();
        out.extend_from_slice(&jpeg[..2]);
        out.extend_from_slice(&[0xFF, 0xE1]);
        out.extend_from_slice(&segment_len.to_be_bytes());
        out.extend_from_slice(&app1);
        out.extend_from_slice(&jpeg[2..]);
        out
    }

    #[test]
    fn exif_orientation_applies_to_dimensions_and_variants() {
        let dir = std::env::temp_dir().join(format!("novadex-exif-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).expect("buat dir");
        let path = dir.join("foto.jpg");
        std::fs::write(&path, jpeg_with_exif_orientation(1000, 600, 6)).expect("tulis fixture");

        // Orientation 6 = putar 90°: tampil 600x1000.
        assert_eq!(oriented_dimensions(&path), Some((600, 1000)));

        let decoded = decode_oriented(&path).expect("decode");
        assert_eq!(decoded.dimensions(), (600, 1000));
        let resized = decoded.resize(480, 800, FilterType::Triangle);
        assert_eq!(resized.dimensions(), (480, 800));

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn variant_paths_follow_convention() {
        assert_eq!(
            variant_candidates("tenants/7/foto.jpg", 480),
            vec!["tenants/7/foto-w480.jpg".to_owned()]
        );
        assert_eq!(
            variant_candidates("umkm/gallery/a.png", 800),
            vec!["umkm/gallery/a-w800.png".to_owned()]
        );
        assert_eq!(
            variant_candidates("tenants/7/foto.webp", 1200),
            vec![
                "tenants/7/foto-w1200.jpg".to_owned(),
                "tenants/7/foto-w1200.png".to_owned()
            ]
        );
        assert!(variant_candidates("tenants/7/foto.gif", 480).is_empty());
    }

    #[test]
    fn variant_detection_and_path_safety() {
        assert!(is_variant_path("tenants/7/foto-w480.jpg"));
        assert!(is_variant_path("foto-w1200.png"));
        assert!(!is_variant_path("tenants/7/foto.jpg"));
        assert!(!is_variant_path("tenants/7/foto-web.jpg"));
        assert!(safe_relative("tenants/7/foto.jpg").is_some());
        assert!(safe_relative("../secret.jpg").is_none());
        assert!(safe_relative("/etc/passwd").is_none());
        assert!(safe_relative("tenants\\7\\foto.jpg").is_none());
        assert!(safe_relative("").is_none());
    }
}
