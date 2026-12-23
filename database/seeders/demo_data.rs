use laravel::db::seeder;
use laravel::model::create;
use laravel::numeric::Decimal;

use crate::models::{Category, District, UmkmProfile, User, UserRole};

struct DemoUmkm {
    name: &'static str,
    email: &'static str,
    category: &'static str,
    description: &'static str,
    whatsapp: &'static str,
    latitude: &'static str,
    longitude: &'static str,
    address: &'static str,
    district: &'static str,
}

#[seeder]
pub async fn demo_data() -> laravel::Result<()> {
    let umkm_data = [
        DemoUmkm {
            name: "Warung Makan Bu Siti",
            email: "busiti@example.com",
            category: "Makanan & Minuman",
            description: "Warung makan tradisional dengan menu masakan Jawa yang lezat. Menyediakan nasi goreng, soto, dan berbagai lauk pauk.",
            whatsapp: "081234567890",
            latitude: "-7.3266000",
            longitude: "110.5008000",
            address: "Argomulyo, Salatiga",
            district: "Argomulyo",
        },
        DemoUmkm {
            name: "Batik Salatiga Indah",
            email: "batik@example.com",
            category: "Fashion & Pakaian",
            description: "Produsen dan penjual batik khas Salatiga dengan motif tradisional dan modern. Melayani pemesanan seragam batik.",
            whatsapp: "081234567891",
            latitude: "-7.3318000",
            longitude: "110.5074000",
            address: "Tingkir, Salatiga",
            district: "Tingkir",
        },
        DemoUmkm {
            name: "Kerajinan Bambu Kreatif",
            email: "bambu@example.com",
            category: "Kerajinan Tangan",
            description: "Membuat berbagai kerajinan dari bambu seperti keranjang, lampu hias, dan furniture. Produk ramah lingkungan.",
            whatsapp: "081234567892",
            latitude: "-7.3189000",
            longitude: "110.5145000",
            address: "Sidorejo, Salatiga",
            district: "Sidorejo",
        },
        DemoUmkm {
            name: "Jasa Desain Grafis Digital",
            email: "design@example.com",
            category: "Teknologi & Digital",
            description: "Menyediakan jasa desain grafis, logo, banner, dan konten media sosial untuk UMKM dan bisnis.",
            whatsapp: "081234567893",
            latitude: "-7.3389000",
            longitude: "110.4924000",
            address: "Sidomukti, Salatiga",
            district: "Sidomukti",
        },
        DemoUmkm {
            name: "Salon Cantik Permata",
            email: "salon@example.com",
            category: "Kesehatan & Kecantikan",
            description: "Salon kecantikan lengkap dengan layanan potong rambut, creambath, facial, dan perawatan kuku.",
            whatsapp: "081234567894",
            latitude: "-7.3231000",
            longitude: "110.4929000",
            address: "Argomulyo, Salatiga",
            district: "Argomulyo",
        },
    ];

    for data in umkm_data {
        let user = create!(User {
            name: data.name.to_owned(),
            email: data.email.to_owned(),
            password: "password",
            role: UserRole::Umkm,
        })
        .await?;

        let category = Category::query()
            .filter(Category::nama_kategori.eq(data.category))
            .first()
            .await?
            .expect("seeded category exists");

        let district = District::query()
            .filter(District::nama_kecamatan.eq(data.district))
            .first()
            .await?
            .expect("seeded district exists");

        create!(UmkmProfile {
            user_id: user.id,
            nama_usaha: data.name.to_owned(),
            slug: crate::services::slug::slugify(data.name),
            kategori_id: category.id,
            kecamatan_id: district.id,
            deskripsi: data.description.to_owned(),
            whatsapp: data.whatsapp.to_owned(),
            latitude: Some(data.latitude.parse::<Decimal>()?),
            longitude: Some(data.longitude.parse::<Decimal>()?),
            alamat_lengkap: Some(data.address.to_owned()),
            is_published: true,
        })
        .await?;
    }

    create!(User {
        name: "Admin NovaDex".to_owned(),
        email: "admin@novadex.com".to_owned(),
        password: "password",
        role: UserRole::Admin,
    })
    .await?;

    create!(User {
        name: "Super Admin".to_owned(),
        email: "superadmin@novadex.com".to_owned(),
        password: "password",
        role: UserRole::SuperAdmin,
    })
    .await?;

    Ok(())
}
