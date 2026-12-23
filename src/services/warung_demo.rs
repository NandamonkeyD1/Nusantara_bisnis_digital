use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{
    Article, Gallery, Page, PageType, Portfolio, Product, Section, SectionType, Service, Tenant,
    Testimonial, Website,
};

/// Konten demo Warung Makan Bu Siti — satu-satunya sumber kebenaran
/// untuk situs tenant demo dan mock showcase landing. Perintah
/// `bnd:warung-demo` menulis konstanta ini ke data tenant lewat
/// lapisan data aplikasi; landing membaca data tenant yang sama
/// (jatuh ke konstanta ini bila tenant belum ada). Idempoten:
/// upsert berdasarkan kunci alami (nama layanan/produk/testimoni,
/// jenis seksi), baris non-kanonis dinonaktifkan (bukan dihapus),
/// jadi aman dijalankan berulang kali.
pub const SLUG: &str = "warung-makan-bu-siti";
pub const COMPANY_NAME: &str = "Warung Makan Bu Siti";
pub const TAGLINE: &str = "Nasi rames & soto ayam kampung di Salatiga sejak 2009";
pub const DESCRIPTION: &str = "Warung Makan Bu Siti adalah warung keluarga di Jl. Diponegoro, Salatiga, yang menyajikan nasi rames, soto ayam kampung, dan lauk rumahan sejak 2009. Semua masakan dimasak segar setiap pagi dari bahan pasar pagi, tanpa pengawet.\n\nPelanggan bisa makan di tempat, membungkus untuk dibawa pulang, atau memesan lewat WhatsApp dan mengambilnya tanpa antre. Warung juga melayani nasi kotak untuk pengajian, arisan, dan acara kantor dengan pemesanan H‑1.";
pub const HERO_TITLE: &str = "Nasi rames hangat, harga warung";
pub const HERO_SUBTITLE: &str = "Warung Makan Bu Siti menyajikan nasi rames, soto ayam kampung, dan lauk rumahan di Salatiga sejak 2009. Makan di tempat atau bungkus — pesan lewat WhatsApp, ambil tanpa antre.";
pub const OPERATING_HOURS: &str = "Senin–Sabtu 07.00–20.00 · Minggu 08.00–15.00";
pub const ADDRESS_LINE: &str = "Jl. Diponegoro No. 88, Salatiga, Jawa Tengah 50711";
pub const PHONE: &str = "0813 5550 2214";
pub const FOUNDED_YEAR: i32 = 2009;

pub struct DemoService {
    pub name: &'static str,
    pub description: &'static str,
}

pub const SERVICES: &[DemoService] = &[
    DemoService {
        name: "Makan di Tempat",
        description: "Meja makan bersih untuk 24 orang. Air putih gratis dan sambal bisa ambil sendiri di meja sambal.",
    },
    DemoService {
        name: "Bungkus & Bawa Pulang",
        description: "Semua menu bisa dibungkus. Minta kuah dipisah bila perjalanan jauh — soto dan sayur kami kemas terpisah.",
    },
    DemoService {
        name: "Pesan WhatsApp, Ambil Sendiri",
        description: "Pesan lewat WhatsApp sebelum berangkat; makanan disiapkan dan tinggal diambil di kasir tanpa antre.",
    },
    DemoService {
        name: "Nasi Kotak untuk Acara",
        description: "Nasi kotak mulai Rp18.000 per kotak, minimal 20 kotak. Pesan paling lambat H‑1 sebelum pukul 15.00.",
    },
];

pub struct DemoProduct {
    pub name: &'static str,
    pub category: &'static str,
    pub price_label: &'static str,
    pub description: &'static str,
}

pub const PRODUCTS: &[DemoProduct] = &[
    DemoProduct {
        name: "Nasi Rames Komplit",
        category: "Makanan",
        price_label: "Rp15.000",
        description: "Nasi putih, ayam suwir, sambal goreng kentang, sayur lodeh, dan kerupuk.",
    },
    DemoProduct {
        name: "Soto Ayam Kampung",
        category: "Makanan",
        price_label: "Rp12.000",
        description: "Kuah bening gurih, suwiran ayam kampung, soun, tauge, dan taburan bawang goreng.",
    },
    DemoProduct {
        name: "Ayam Goreng + Nasi",
        category: "Makanan",
        price_label: "Rp17.000",
        description: "Ayam ungkep bumbu kuning digoreng kering, lalapan segar, dan sambal terasi.",
    },
    DemoProduct {
        name: "Nasi Pecel",
        category: "Makanan",
        price_label: "Rp10.000",
        description: "Sayuran rebus disiram sambal kacang, peyek kacang, dan rempeyek teri.",
    },
    DemoProduct {
        name: "Mie Goreng Jawa",
        category: "Makanan",
        price_label: "Rp13.000",
        description: "Mie telur dimasak dengan api besar bersama kol, sawi, dan telur orak-arik.",
    },
    DemoProduct {
        name: "Es Teh Manis",
        category: "Minuman",
        price_label: "Rp4.000",
        description: "Teh melati diseduh pekat dengan es batu kristal. Gelas besar 350 ml.",
    },
    DemoProduct {
        name: "Kopi Tubruk",
        category: "Minuman",
        price_label: "Rp5.000",
        description: "Kopi robusta Temanggung diseduh tubruk, gula disajikan terpisah.",
    },
    DemoProduct {
        name: "Gorengan Campur (3 pcs)",
        category: "Camilan",
        price_label: "Rp5.000",
        description: "Bakwan sayur, tahu isi, dan tempe mendoan — digoreng bergantian sejak pagi.",
    },
];

pub struct DemoTestimonial {
    pub name: &'static str,
    pub rating: u8,
    pub comment: &'static str,
}

pub const TESTIMONIALS: &[DemoTestimonial] = &[
    DemoTestimonial {
        name: "Ratna Wulandari",
        rating: 5,
        comment: "Soto ayamnya gurih dan ayamnya empuk. Saya langganan makan siang di sini sejak kantor pindah ke dekat Diponegoro.",
    },
    DemoTestimonial {
        name: "Budi Santoso",
        rating: 5,
        comment: "Pesan nasi kotak 50 untuk pengajian, datang tepat waktu dan lauknya masih hangat. Sambalnya juara.",
    },
    DemoTestimonial {
        name: "Dewi Anggraini",
        rating: 4,
        comment: "Nasi ramesnya porsi pas dan harganya bersahabat. Jam makan siang agak antre, jadi saya pesan lewat WhatsApp dulu.",
    },
    DemoTestimonial {
        name: "Pak Haji Slamet",
        rating: 5,
        comment: "Kopi tubruk dan gorengan pagi di sini sudah jadi rutinitas saya. Bu Siti hafal pesanan pelanggan tetapnya.",
    },
];

pub const GALLERY_CAPTIONS: &[&str] = &[
    "Etalase lauk pagi hari",
    "Soto ayam baru matang",
    "Meja makan siang hari",
    "Dapur Bu Siti",
    "Gorengan baru diangkat",
    "Nasi kotak siap antar",
];

pub struct DemoPortfolio {
    pub name: &'static str,
    pub category: &'static str,
    pub description: &'static str,
}

/// Bukti pesanan nasi kotak/acara — menggantikan portofolio fixture
/// bisnis lain yang dulu menempel di tenant demo.
pub const PORTFOLIOS: &[DemoPortfolio] = &[
    DemoPortfolio {
        name: "Nasi Kotak 120 Box — Pengajian RT 05",
        category: "Pengajian",
        description: "120 nasi kotak lauk ayam goreng, sambal, dan lalapan untuk pengajian rutin warga. Dipesan H‑1, diantar sebelum Magrib.",
    },
    DemoPortfolio {
        name: "Tumpeng & Nasi Kotak — Syukuran Kantor",
        category: "Acara Kantor",
        description: "Satu tumpeng besar dan 60 nasi kotak untuk syukuran pembukaan kantor. Menu disesuaikan permintaan: tanpa jeroan, sambal dipisah.",
    },
    DemoPortfolio {
        name: "Paket Buka Bersama 80 Porsi",
        category: "Buka Bersama",
        description: "80 porsi nasi rames plus es teh untuk buka bersama komunitas. Sebagian porsi dibungkus untuk dibawa pulang.",
    },
];

pub struct DemoArticle {
    pub title: &'static str,
    pub slug: &'static str,
    pub excerpt: &'static str,
    pub body: &'static str,
}

/// Artikel warung — menggantikan artikel fixture bisnis batik yang
/// dulu tampil di tenant demo.
pub const ARTICLES: &[DemoArticle] = &[
    DemoArticle {
        title: "Tips Pesan Nasi Kotak untuk Acara Kantor",
        slug: "tips-pesan-nasi-kotak-untuk-acara-kantor",
        excerpt: "Pesan H‑1 sebelum pukul 15.00, tentukan lauk dan level sambal, dan sisakan 5% porsi cadangan. Begini cara pelanggan kantor kami biasanya memesan.",
        body: "Memesan nasi kotak untuk acara kantor tidak perlu ribet. Kunci utamanya: pesan sehari sebelumnya sebelum pukul 15.00 agar dapur bisa menyiapkan bahan dari pasar pagi.\n\nSaat memesan lewat WhatsApp, sebutkan jumlah kotak, pilihan lauk (ayam goreng, telur balado, atau ikan), dan apakah sambal mau dicampur atau dipisah. Untuk acara di atas 50 kotak, kami sarankan menambah sekitar 5% porsi cadangan untuk tamu yang datang mendadak.\n\nPembayaran bisa transfer atau tunai saat pengambilan. Kotak siap diambil sesuai jam yang disepakati, dan untuk pesanan di dalam kota Salatiga kami bisa membantu pengantaran dengan ongkos kirim sesuai jarak.",
    },
    DemoArticle {
        title: "Kenapa Soto Ayam Kampung Kami Sering Habis sebelum Dzuhur",
        slug: "kenapa-soto-ayam-kampung-kami-sering-habis-sebelum-dzuhur",
        excerpt: "Kuah dimasak sekali di pagi hari dari ayam kampung utuh, tanpa penyedap berlebih. Kalau habis, kami tidak memasak ulang — besok pagi baru ada lagi.",
        body: "Soto ayam kampung di warung kami dimasak satu kali setiap pagi. Ayam kampung utuh direbus perlahan bersama rempah, lalu kuahnya disaring dan dibumbui. Karena dimasak dari bahan segar pasar pagi, jumlahnya terbatas: biasanya 40 sampai 50 porsi.\n\nKami sengaja tidak memasak ulang di siang hari. Kuah yang dimasak terburu-buru rasanya berbeda, dan ayam kampung segar tidak selalu tersedia di pasar siang. Jadi kalau soto habis sebelum Dzuhur, itu tanda porsi hari itu sudah selesai — besok pagi kami masak lagi.\n\nKalau ingin kebagian, datanglah sebelum pukul 11.00 atau pesan dulu lewat WhatsApp. Pesanan yang sudah dibayar kami sisihkan dan tidak dijual ke pelanggan lain.",
    },
];

pub struct ApplySummary {
    pub tenant_id: u64,
    pub services: usize,
    pub products: usize,
    pub testimonials: usize,
    pub portfolios: usize,
    pub articles: usize,
    pub galleries_retitled: usize,
    pub deactivated: usize,
}

/// Terapkan konten demo ke tenant warung. Mengembalikan ringkasan
/// untuk dicetak perintah konsol. Tenant lain tidak disentuh.
pub async fn apply() -> laravel::Result<ApplySummary> {
    // SF-6 fase 1 — preflight baca-saja: SEMUA catatan wajib
    // (tenant, website, halaman beranda) dan seluruh koleksi yang
    // akan ditulis dimuat sebelum penulisan pertama, jadi perintah
    // tidak pernah bermutasi sebagian lalu gagal di pemeriksaan
    // halaman beranda. Fase 2 menjalankan semua penulisan dalam
    // satu transaksi (penulisan model bergabung ke transaksi tugas
    // ini; create! bersarang menjadi savepoint), sehingga kegagalan
    // di tengah jalan menggulung balik seluruh penerapan.
    let tenant = Tenant::query()
        .filter(Tenant::slug.eq(SLUG))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;
    let tenant_id = tenant.id;

    let website = Website::query()
        .filter(Website::tenant_id.eq(tenant_id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    let pages = Page::query().filter(Page::tenant_id.eq(tenant_id)).get().await?;
    let home_id = pages
        .iter()
        .find(|page| page.r#type == PageType::Home)
        .map(|page| page.id)
        .ok_or_else(|| laravel::abort(404))?;

    let sections = Section::query().filter(Section::page_id.eq(home_id)).get().await?;
    let services = Service::query().filter(Service::tenant_id.eq(tenant_id)).get().await?;
    let products = Product::query().filter(Product::tenant_id.eq(tenant_id)).get().await?;
    let testimonials = Testimonial::query().filter(Testimonial::tenant_id.eq(tenant_id)).get().await?;
    let portfolios = Portfolio::query().filter(Portfolio::tenant_id.eq(tenant_id)).get().await?;
    let articles = Article::query().filter(Article::tenant_id.eq(tenant_id)).get().await?;
    let galleries = Gallery::query()
        .filter(Gallery::tenant_id.eq(tenant_id))
        .order_by(Gallery::sort_order.asc())
        .order_by(Gallery::id.asc())
        .get()
        .await?;

    laravel::db::transaction(async move |_tx| {
        let mut tenant = tenant;
        update!(tenant {
            company_name: COMPANY_NAME.to_owned(),
            tagline: Some(TAGLINE.to_owned()),
            description: Some(DESCRIPTION.to_owned()),
            founded_year: Some(FOUNDED_YEAR),
            business_category: Some("Warung Makan".to_owned()),
            address: Some("Jl. Diponegoro No. 88".to_owned()),
            city: Some("Salatiga".to_owned()),
            province: Some("Jawa Tengah".to_owned()),
            postal_code: Some("50711".to_owned()),
            country: Some("Indonesia".to_owned()),
            phone: Some(PHONE.to_owned()),
            email: Some("halo@warungbusiti.id".to_owned()),
            whatsapp: Some(PHONE.to_owned()),
            operating_hours: Some(OPERATING_HOURS.to_owned()),
        })
        .await?;

        let mut website = website;
        update!(website {
            hero_title: Some(HERO_TITLE.to_owned()),
            hero_subtitle: Some(HERO_SUBTITLE.to_owned()),
            hero_cta_label: Some("Lihat Menu".to_owned()),
            hero_cta_url: Some("#menu".to_owned()),
            banner_text: Some("Nasi kotak untuk acara: pesan minimal 20 kotak, siap H‑1.".to_owned()),
            meta_title: Some("Warung Makan Bu Siti — Nasi Rames & Soto Ayam di Salatiga".to_owned()),
            meta_description: Some(
                "Warung Makan Bu Siti di Jl. Diponegoro, Salatiga: nasi rames Rp15.000, soto ayam kampung Rp12.000, buka Senin–Sabtu 07.00–20.00. Pesan lewat WhatsApp."
                    .to_owned(),
            ),
        })
        .await?;

        // Halaman: judul Menu untuk halaman produk; isi Tentang dari
        // deskripsi yang sama agar halaman dan seksi beranda sepakat.
        for mut page in pages {
            match page.r#type {
                PageType::Products => {
                    update!(page { title: "Menu".to_owned() }).await?;
                }
                PageType::About => {
                    update!(page { body: Some(DESCRIPTION.to_owned()) }).await?;
                }
                _ => {}
            }
        }

        // Seksi beranda per jenis: judul/subjudul/bodi kanonis; seksi
        // Produk dan Statistik dibuat bila belum ada.
        let section_specs: [(SectionType, &str, &str, Option<&str>, i32); 9] = [
            (SectionType::About, "Tentang Bu Siti", "Warung keluarga di Salatiga sejak 2009", Some(DESCRIPTION), 10),
            (SectionType::Services, "Pesan & Layanan", "Makan di tempat, bungkus, atau pesan dulu lewat WhatsApp.", None, 20),
            (SectionType::Products, "Menu Andalan", "Harga per porsi, sudah termasuk sambal. Nasi tambah Rp3.000.", None, 30),
            (SectionType::Stats, "Warung Bu Siti dalam Angka", "", None, 40),
            (SectionType::Gallery, "Galeri Warung", "Etalase lauk, dapur, dan meja makan kami.", None, 50),
            (SectionType::Portfolio, "Nasi Kotak & Acara", "Pesanan nasi kotak dan tumpeng untuk pengajian, arisan, dan acara kantor.", None, 55),
            (SectionType::Testimonials, "Kata Pelanggan", "Ulasan pelanggan warung kami.", None, 60),
            (
                SectionType::Contact,
                "Hubungi & Kunjungi Kami",
                "Jl. Diponegoro No. 88, Salatiga — buka Senin–Sabtu 07.00–20.00, Minggu 08.00–15.00.",
                None,
                70,
            ),
            (SectionType::Hero, "", "", None, 0),
        ];
        let mut sections = sections;
        for (kind, title, subtitle, body, sort_order) in section_specs {
            match sections.iter_mut().find(|section| section.r#type == kind) {
                Some(section) => {
                    update!(section {
                        title: if title.is_empty() { section.title.clone() } else { Some(title.to_owned()) },
                        subtitle: if subtitle.is_empty() { section.subtitle.clone() } else { Some(subtitle.to_owned()) },
                        body: body.map(str::to_owned).or(section.body.clone()),
                        sort_order,
                        is_active: true,
                    })
                    .await?;
                }
                None => {
                    create!(Section {
                        tenant_id,
                        page_id: home_id,
                        r#type: kind,
                        title: if title.is_empty() { None } else { Some(title.to_owned()) },
                        subtitle: if subtitle.is_empty() { None } else { Some(subtitle.to_owned()) },
                        body: body.map(str::to_owned),
                        sort_order,
                        is_active: true,
                    })
                    .await?;
                }
            }
        }

        let mut deactivated = 0usize;

        let mut services = services;
        for (index, spec) in SERVICES.iter().enumerate() {
            match services.iter_mut().find(|service| service.name == spec.name) {
                Some(service) => {
                    update!(service {
                        description: Some(spec.description.to_owned()),
                        sort_order: index as i32 * 10,
                        is_active: true,
                    })
                    .await?;
                }
                None => {
                    create!(Service {
                        tenant_id,
                        name: spec.name.to_owned(),
                        description: Some(spec.description.to_owned()),
                        sort_order: index as i32 * 10,
                        is_active: true,
                    })
                    .await?;
                }
            }
        }
        for service in services.iter_mut() {
            if service.is_active && !SERVICES.iter().any(|spec| spec.name == service.name) {
                update!(service { is_active: false }).await?;
                deactivated += 1;
            }
        }

        let mut products = products;
        for (index, spec) in PRODUCTS.iter().enumerate() {
            match products.iter_mut().find(|product| product.name == spec.name) {
                Some(product) => {
                    update!(product {
                        description: Some(spec.description.to_owned()),
                        category: Some(spec.category.to_owned()),
                        price_label: Some(spec.price_label.to_owned()),
                        sort_order: index as i32 * 10,
                        is_active: true,
                    })
                    .await?;
                }
                None => {
                    create!(Product {
                        tenant_id,
                        name: spec.name.to_owned(),
                        description: Some(spec.description.to_owned()),
                        category: Some(spec.category.to_owned()),
                        price_label: Some(spec.price_label.to_owned()),
                        sort_order: index as i32 * 10,
                        is_active: true,
                    })
                    .await?;
                }
            }
        }
        for product in products.iter_mut() {
            if product.is_active && !PRODUCTS.iter().any(|spec| spec.name == product.name) {
                update!(product { is_active: false }).await?;
                deactivated += 1;
            }
        }

        let mut testimonials = testimonials;
        for (index, spec) in TESTIMONIALS.iter().enumerate() {
            match testimonials.iter_mut().find(|testimonial| testimonial.name == spec.name) {
                Some(testimonial) => {
                    update!(testimonial {
                        comment: spec.comment.to_owned(),
                        rating: spec.rating,
                        sort_order: index as i32 * 10,
                        is_published: true,
                    })
                    .await?;
                }
                None => {
                    create!(Testimonial {
                        tenant_id,
                        name: spec.name.to_owned(),
                        comment: spec.comment.to_owned(),
                        rating: spec.rating,
                        sort_order: index as i32 * 10,
                        is_published: true,
                    })
                    .await?;
                }
            }
        }
        for testimonial in testimonials.iter_mut() {
            if testimonial.is_published && !TESTIMONIALS.iter().any(|spec| spec.name == testimonial.name) {
                update!(testimonial { is_published: false }).await?;
                deactivated += 1;
            }
        }

        let mut portfolios = portfolios;
        for (index, spec) in PORTFOLIOS.iter().enumerate() {
            match portfolios.iter_mut().find(|portfolio| portfolio.name == spec.name) {
                Some(portfolio) => {
                    update!(portfolio {
                        description: Some(spec.description.to_owned()),
                        category: Some(spec.category.to_owned()),
                        sort_order: index as i32 * 10,
                        is_active: true,
                    })
                    .await?;
                }
                None => {
                    create!(Portfolio {
                        tenant_id,
                        name: spec.name.to_owned(),
                        description: Some(spec.description.to_owned()),
                        category: Some(spec.category.to_owned()),
                        sort_order: index as i32 * 10,
                        is_active: true,
                    })
                    .await?;
                }
            }
        }
        for portfolio in portfolios.iter_mut() {
            if portfolio.is_active && !PORTFOLIOS.iter().any(|spec| spec.name == portfolio.name) {
                update!(portfolio { is_active: false }).await?;
                deactivated += 1;
            }
        }

        let mut articles = articles;
        for spec in ARTICLES {
            match articles.iter_mut().find(|article| article.slug == spec.slug) {
                Some(article) => {
                    update!(article {
                        title: spec.title.to_owned(),
                        excerpt: Some(spec.excerpt.to_owned()),
                        body: Some(spec.body.to_owned()),
                        is_published: true,
                    })
                    .await?;
                }
                None => {
                    create!(Article {
                        tenant_id,
                        title: spec.title.to_owned(),
                        slug: spec.slug.to_owned(),
                        excerpt: Some(spec.excerpt.to_owned()),
                        body: Some(spec.body.to_owned()),
                        is_published: true,
                        published_at: Some(laravel::now()),
                    })
                    .await?;
                }
            }
        }
        for article in articles.iter_mut() {
            if article.is_published && !ARTICLES.iter().any(|spec| spec.slug == article.slug) {
                update!(article { is_published: false }).await?;
                deactivated += 1;
            }
        }

        // Galeri: beri judul spesifik pada foto yang sudah ada (berdasarkan
        // urutan tampil); tidak ada berkas gambar yang dibuat atau dihapus.
        let mut galleries_retitled = 0usize;
        for (index, mut gallery) in galleries.into_iter().enumerate() {
            let caption = GALLERY_CAPTIONS[index % GALLERY_CAPTIONS.len()];
            update!(gallery {
                title: Some(caption.to_owned()),
                alt_text: Some(format!("{caption} di Warung Makan Bu Siti")),
            })
            .await?;
            galleries_retitled += 1;
        }

        Ok(ApplySummary {
            tenant_id,
            services: SERVICES.len(),
            products: PRODUCTS.len(),
            testimonials: TESTIMONIALS.len(),
            portfolios: PORTFOLIOS.len(),
            articles: ARTICLES.len(),
            galleries_retitled,
            deactivated,
        })
    })
    .await
}
