use laravel::db::Json;
use laravel::http::UploadedFile;
use laravel::model::{create, update};
use laravel::pagination::Paginator;
use laravel::storage;
use laravel::time::Dates as _;

use crate::models::{UmkmProfile, User};

pub struct ProfileData {
    pub nama_usaha: String,
    pub kategori_id: u64,
    pub kecamatan_id: u64,
    pub deskripsi: String,
    pub whatsapp: String,
}

pub async fn create_profile(user: &User, data: &ProfileData) -> laravel::Result<UmkmProfile> {
    // The creating hook generates the unique slug, SEO fields, and score.
    create!(UmkmProfile {
        user_id: user.id,
        nama_usaha: &data.nama_usaha,
        slug: "",
        kategori_id: data.kategori_id,
        kecamatan_id: data.kecamatan_id,
        deskripsi: &data.deskripsi,
        whatsapp: &data.whatsapp,
    })
    .await
}

pub async fn update_profile(profile: &mut UmkmProfile, data: &ProfileData) -> laravel::Result<()> {
    // The slug is never regenerated on update (PHP parity).
    update!(profile {
        nama_usaha: &data.nama_usaha,
        kategori_id: data.kategori_id,
        kecamatan_id: data.kecamatan_id,
        deskripsi: &data.deskripsi,
        whatsapp: &data.whatsapp,
    })
    .await
}

pub async fn toggle_publish(profile: &mut UmkmProfile) -> laravel::Result<bool> {
    let published = !profile.is_published;

    update!(profile {
        is_published: published
    })
    .await?;

    Ok(published)
}

pub async fn upload_logo(profile: &mut UmkmProfile, file: &UploadedFile) -> laravel::Result<String> {
    if let Some(old) = &profile.logo_path {
        storage::disk("public")?.delete(old).await?;
        crate::services::images::delete_variants_best_effort(old).await;
    }

    let path = file.store("umkm/logos").disk("public").await?;
    crate::services::images::generate_variants_best_effort(&path).await;

    update!(profile { logo_path: &path }).await?;

    Ok(path)
}

pub async fn upload_gallery_photo(
    profile: &mut UmkmProfile,
    file: &UploadedFile,
) -> laravel::Result<Result<(), &'static str>> {
    let mut photos = profile.photos_vec();

    if photos.len() >= 3 {
        return Ok(Err("Maximum 3 photos allowed"));
    }

    let path = file.store("umkm/gallery").disk("public").await?;
    crate::services::images::generate_variants_best_effort(&path).await;
    photos.push(path);

    update!(profile { photos: Json(photos) }).await?;

    Ok(Ok(()))
}

pub async fn delete_gallery_photo(profile: &mut UmkmProfile, photo_path: &str) -> laravel::Result<()> {
    let photos: Vec<String> = profile
        .photos_vec()
        .into_iter()
        .filter(|path| path != photo_path)
        .collect();

    storage::disk("public")?.delete(photo_path).await?;
    crate::services::images::delete_variants_best_effort(photo_path).await;

    update!(profile { photos: Json(photos) }).await
}

#[derive(Clone, Debug, Default)]
pub struct CatalogFilters {
    pub category: Option<u64>,
    pub district: Option<u64>,
    pub search: Option<String>,
    pub sort: String,
}

pub async fn public_catalog(filters: &CatalogFilters) -> laravel::Result<Paginator<UmkmProfile>> {
    let mut query = UmkmProfile::query()
        .with((UmkmProfile::category, UmkmProfile::district))
        .filter(UmkmProfile::is_published.eq(true));

    if let Some(category) = filters.category {
        query = query.filter(UmkmProfile::kategori_id.eq(category));
    }

    if let Some(district) = filters.district {
        query = query.filter(UmkmProfile::kecamatan_id.eq(district));
    }

    if let Some(search) = filters.search.as_deref().filter(|term| !term.is_empty()) {
        query = query.filter(UmkmProfile::nama_usaha.contains(search) | UmkmProfile::deskripsi.contains(search));
    }

    query = match filters.sort.as_str() {
        "oldest" => query.oldest(UmkmProfile::created_at),
        "name_asc" => query.order_by(UmkmProfile::nama_usaha),
        "name_desc" => query.order_by(UmkmProfile::nama_usaha.desc()),
        "completion" => query.order_by(UmkmProfile::profile_completion_score.desc()),
        _ => query.latest(UmkmProfile::created_at),
    };

    query.paginate(12).await
}

fn csv_field(value: &str) -> String {
    if value.contains([',', '"', '\n', '\r']) {
        format!("\"{}\"", value.replace('"', "\"\""))
    } else {
        value.to_owned()
    }
}

fn csv_row(fields: &[String]) -> String {
    let mut row = fields
        .iter()
        .map(|field| csv_field(field))
        .collect::<Vec<_>>()
        .join(",");
    row.push('\n');
    row
}

/// CSV export shared by the admin (privacy-safe) and super admin
/// (full contact columns) exports, mirroring the PHP fputcsv output.
pub fn export_csv(profiles: &[UmkmProfile], include_contacts: bool) -> String {
    let mut csv = String::from("\u{feff}");

    let mut header = vec![
        "Nama Usaha".to_owned(),
        "Kategori".to_owned(),
        "Kecamatan".to_owned(),
        "Pemilik".to_owned(),
    ];
    if include_contacts {
        header.push("Email Pemilik".to_owned());
        header.push("WhatsApp".to_owned());
    }
    header.extend([
        "Deskripsi".to_owned(),
        "Alamat".to_owned(),
        "Latitude".to_owned(),
        "Longitude".to_owned(),
        "Status".to_owned(),
        "Skor Kelengkapan".to_owned(),
        "Tanggal Daftar".to_owned(),
    ]);
    csv.push_str(&csv_row(&header));

    for profile in profiles {
        let mut row = vec![
            profile.nama_usaha.clone(),
            profile.category.nama_kategori.clone(),
            profile.district.nama_kecamatan.clone(),
            profile.user.name.clone(),
        ];
        if include_contacts {
            row.push(profile.user.email.clone());
            row.push(profile.whatsapp.clone());
        }
        row.extend([
            profile.deskripsi.clone(),
            profile.alamat_lengkap.clone().unwrap_or_default(),
            profile.latitude.as_ref().map(ToString::to_string).unwrap_or_default(),
            profile.longitude.as_ref().map(ToString::to_string).unwrap_or_default(),
            if profile.is_published {
                "Aktif".to_owned()
            } else {
                "Nonaktif".to_owned()
            },
            format!("{}%", profile.profile_completion_score),
            profile.created_at.format("%Y-%m-%d %H:%M:%S"),
        ]);
        csv.push_str(&csv_row(&row));
    }

    if !include_contacts {
        csv.push('\n');
        csv.push_str(&csv_row(&["CATATAN PRIVASI:".to_owned()]));
        csv.push_str(&csv_row(&[
            "Data kontak (WhatsApp & Email) tidak disertakan dalam export untuk menjaga privasi UMKM.".to_owned(),
        ]));
        csv.push_str(&csv_row(&[
            "Untuk menghubungi UMKM, gunakan halaman publik atau sistem flagging.".to_owned(),
        ]));
    }

    csv
}

/// Store an uploaded image on the public disk under `dir`, returning the
/// storage-relative path. Used by the BND tenant workspace.
pub async fn store_upload(
    file: laravel::http::UploadedFile,
    dir: &str,
) -> laravel::Result<String> {
    let path = file.store(dir).disk("public").await?;
    crate::services::images::generate_variants_best_effort(&path).await;
    Ok(path.to_string())
}

/// Store a private upload (payment proofs) on the local disk, which is
/// never served directly over HTTP; reads go through an authorized
/// handler instead.
pub async fn store_upload_private(
    file: laravel::http::UploadedFile,
    dir: &str,
) -> laravel::Result<String> {
    let path = file.store(dir).disk("local").await?;
    Ok(path.to_string())
}
