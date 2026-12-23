use crate::models::UmkmProfile;

#[derive(Clone, Debug)]
pub struct Completion {
    pub score: u8,
    pub status: &'static str,
    pub color: &'static str,
    pub missing: Vec<&'static str>,
}

pub fn score(profile: &UmkmProfile) -> u8 {
    evaluate(profile).score
}

pub fn evaluate(profile: &UmkmProfile) -> Completion {
    let has_photo = profile
        .logo_path
        .as_deref()
        .map(|path| !path.is_empty())
        .unwrap_or(false)
        || !profile.photos_vec().is_empty();

    evaluate_parts(
        &profile.nama_usaha,
        profile.kategori_id,
        profile.kecamatan_id,
        &profile.deskripsi,
        &profile.whatsapp,
        has_photo,
        profile.has_location(),
    )
}

pub fn evaluate_parts(
    nama_usaha: &str,
    kategori_id: u64,
    kecamatan_id: u64,
    deskripsi: &str,
    whatsapp: &str,
    has_photo: bool,
    has_location: bool,
) -> Completion {
    let mut score: u8 = 0;
    let mut missing: Vec<&'static str> = Vec::new();

    if !nama_usaha.trim().is_empty() {
        score += 15;
    } else {
        missing.push("Nama usaha belum diisi");
    }

    if kategori_id > 0 {
        score += 15;
    } else {
        missing.push("Kategori belum dipilih");
    }

    if kecamatan_id > 0 {
        score += 15;
    } else {
        missing.push("Kecamatan belum dipilih");
    }

    if deskripsi.trim().chars().count() >= 50 {
        score += 15;
    } else {
        missing.push("Deskripsi terlalu singkat (minimal 50 karakter)");
    }

    if !whatsapp.trim().is_empty() {
        score += 15;
    } else {
        missing.push("Nomor WhatsApp belum diisi");
    }

    if has_photo {
        score += 15;
    } else {
        missing.push("Belum ada foto usaha (minimal 1 foto dianjurkan)");
    }

    if has_location {
        score += 10;
    } else {
        missing.push("Lokasi usaha belum ditambahkan (opsional)");
    }

    let (status, color) = if score < 50 {
        ("Profil Dasar", "red")
    } else if score < 80 {
        ("Profil Lengkap", "yellow")
    } else {
        ("Profil Optimal", "green")
    };

    Completion {
        score,
        status,
        color,
        missing,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn long_description() -> String {
        "x".repeat(60)
    }

    #[test]
    fn full_profile_scores_one_hundred() {
        let result = evaluate_parts("Warung", 1, 1, &long_description(), "081234567890", true, true);
        assert_eq!(result.score, 100);
        assert_eq!(result.status, "Profil Optimal");
        assert!(result.missing.is_empty());
    }

    #[test]
    fn missing_photo_and_location_scores_seventy_five() {
        let result = evaluate_parts("Warung", 1, 1, &long_description(), "081234567890", false, false);
        assert_eq!(result.score, 75);
        assert_eq!(result.status, "Profil Lengkap");
        assert_eq!(result.missing.len(), 2);
    }

    #[test]
    fn short_description_loses_fifteen_points() {
        let result = evaluate_parts("Warung", 1, 1, "pendek", "081234567890", false, false);
        assert_eq!(result.score, 60);
        assert!(
            result
                .missing
                .contains(&"Deskripsi terlalu singkat (minimal 50 karakter)")
        );
    }
}
