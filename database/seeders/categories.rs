use laravel::db::seeder;
use laravel::model::create;

use crate::models::Category;

#[seeder]
pub async fn categories() -> laravel::Result<()> {
    let categories = [
        ("Makanan & Minuman", "makanan-minuman", "utensils"),
        ("Fashion & Pakaian", "fashion-pakaian", "shirt"),
        ("Kerajinan Tangan", "kerajinan-tangan", "palette"),
        ("Jasa & Layanan", "jasa-layanan", "briefcase"),
        ("Pertanian & Perkebunan", "pertanian-perkebunan", "leaf"),
        ("Teknologi & Digital", "teknologi-digital", "laptop"),
        ("Kesehatan & Kecantikan", "kesehatan-kecantikan", "heart"),
        ("Pendidikan & Pelatihan", "pendidikan-pelatihan", "book"),
    ];

    for (nama_kategori, slug, icon) in categories {
        create!(Category {
            nama_kategori: nama_kategori.to_owned(),
            slug: slug.to_owned(),
            icon: Some(icon.to_owned()),
        })
        .await?;
    }

    Ok(())
}
