use crate::models::{Category, District, UmkmProfile};

pub async fn generate_for_profile(profile: &UmkmProfile) -> laravel::Result<(String, String)> {
    generate_for(
        &profile.nama_usaha,
        profile.kategori_id,
        profile.kecamatan_id,
        &profile.deskripsi,
    )
    .await
}

pub async fn generate_for(
    nama_usaha: &str,
    kategori_id: u64,
    kecamatan_id: u64,
    deskripsi: &str,
) -> laravel::Result<(String, String)> {
    let category_name = if kategori_id > 0 {
        Category::find(kategori_id)
            .await?
            .map(|category| category.nama_kategori)
    } else {
        None
    };

    let district_name = if kecamatan_id > 0 {
        District::find(kecamatan_id)
            .await?
            .map(|district| district.nama_kecamatan)
    } else {
        None
    };

    Ok((
        generate_title(nama_usaha, category_name.as_deref(), district_name.as_deref()),
        generate_description(deskripsi),
    ))
}

pub fn generate_title(name: &str, category: Option<&str>, district: Option<&str>) -> String {
    let mut parts: Vec<String> = Vec::new();

    if !name.trim().is_empty() {
        parts.push(name.trim().to_owned());
    }

    if let Some(category) = category.filter(|value| !value.trim().is_empty()) {
        parts.push(category.trim().to_owned());
    }

    let district = district.filter(|value| !value.trim().is_empty()).unwrap_or("Salatiga");
    parts.push(format!("di {district}"));

    let mut title = format!("{} | NovaDex", parts.join(" - "));

    if title.chars().count() > 60 {
        title = format!("{}...", truncate_chars(&title, 57));
    }

    title
}

pub fn generate_description(deskripsi: &str) -> String {
    let plain = strip_tags(deskripsi);

    if plain.chars().count() > 155 {
        format!("{}...", truncate_chars(&plain, 152))
    } else {
        plain
    }
}

fn truncate_chars(text: &str, max: usize) -> String {
    text.chars().take(max).collect()
}

pub fn alt_text(nama_usaha: &str, kind: &str, index: Option<usize>) -> String {
    match kind {
        "logo" => format!("{nama_usaha} - Logo"),
        "photo" => format!("{nama_usaha} - Foto {}", index.unwrap_or(0) + 1),
        _ => nama_usaha.to_owned(),
    }
}

pub fn placeholder(nama_usaha: &str, category_name: &str) -> String {
    let category_emojis = [
        ("kuliner", "🍽️"),
        ("fashion", "👕"),
        ("kerajinan", "🎨"),
        ("jasa", "🔧"),
        ("teknologi", "💻"),
        ("pendidikan", "📚"),
        ("kesehatan", "🏥"),
        ("pertanian", "🌾"),
        ("otomotif", "🚗"),
        ("properti", "🏠"),
    ];

    let lowered = category_name.to_lowercase();
    for (keyword, emoji) in category_emojis {
        if lowered.contains(keyword) {
            return emoji.to_owned();
        }
    }

    let initial = nama_usaha.chars().next().unwrap_or(' ').to_ascii_uppercase();
    if initial.is_ascii_uppercase() {
        return initial.to_string();
    }

    "🏪".to_owned()
}

fn strip_tags(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    let mut in_tag = false;

    for ch in text.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }

    out.trim().to_owned()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn title_joins_parts_with_novadex_suffix() {
        assert_eq!(
            generate_title("Batik Indah", Some("Fashion"), Some("Tingkir")),
            "Batik Indah - Fashion - di Tingkir | NovaDex"
        );
    }

    #[test]
    fn seeded_style_title_truncates_like_php() {
        // 64 chars joined -> PHP substr(0,57).'...' (60 total)
        assert_eq!(
            generate_title("Warung Makan Bu Siti", Some("Makanan & Minuman"), Some("Argomulyo")),
            "Warung Makan Bu Siti - Makanan & Minuman - di Argomulyo |..."
        );
    }

    #[test]
    fn title_falls_back_to_salatiga() {
        assert_eq!(
            generate_title("Batik Indah", None, None),
            "Batik Indah - di Salatiga | NovaDex"
        );
    }

    #[test]
    fn long_title_truncates_to_sixty_chars() {
        let title = generate_title(
            "Toko Oleh Oleh Khas Salatiga Yang Sangat Lengkap Dan Terkenal",
            Some("Makanan & Minuman"),
            Some("Sidomukti"),
        );
        assert_eq!(title.chars().count(), 60);
        assert!(title.ends_with("..."));
    }

    #[test]
    fn description_strips_tags_and_truncates() {
        let long = format!("<p>{}</p>", "a".repeat(200));
        let description = generate_description(&long);
        assert_eq!(description.chars().count(), 155);
        assert!(description.ends_with("..."));
        assert!(!description.contains('<'));
    }
}
