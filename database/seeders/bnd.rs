use laravel::db::{Json, seeder};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{
    Addon, AddonCategory, AddonKind, Package, PackageFeatures, ProfessionalService, TemplateTier, WebsiteTemplate,
};
use crate::services::settings;

/// BisnisNusantaraDigital catalog seed (spec §3, §7, §8). Idempotent:
/// rows are matched by slug and updated, so re-running never duplicates
/// and Super Admin price edits made afterwards are the source of truth
/// only until the next deliberate reseed.
#[seeder]
pub async fn bnd() -> laravel::Result<()> {
    seed_packages().await?;
    seed_addons().await?;
    seed_templates().await?;
    seed_professional_services().await?;
    seed_settings().await?;
    Ok(())
}

async fn seed_packages() -> laravel::Result<()> {
    let packages: [(&str, &str, &str, [u64; 4], [i32; 8], PackageFeatures, i32); 3] = [
        (
            "starter",
            "Starter",
            "Website sederhana untuk UMKM dan perusahaan yang baru go-digital.",
            [59_000, 159_000, 299_000, 590_000],
            [5, 5, 5, 5, 10, 5, 0, 8],
            PackageFeatures::starter(),
            10,
        ),
        (
            "business",
            "Business",
            "Website lebih lengkap dengan warna, font, dan domain sendiri.",
            [119_000, 319_000, 599_000, 1_190_000],
            [10, 15, 15, 15, 30, 10, 10, 12],
            PackageFeatures::business(),
            20,
        ),
        (
            "professional",
            "Professional",
            "Fleksibilitas penuh: semua template, SEO per halaman, tanpa branding.",
            [249_000, 669_000, 1_249_000, 2_490_000],
            [20, 30, 30, 30, 75, 30, 30, 20],
            PackageFeatures::professional(),
            30,
        ),
    ];

    for (slug, name, tagline, prices, quotas, features, sort_order) in packages {
        let existing = Package::query().filter(Package::slug.eq(slug)).first().await?;
        match existing {
            Some(mut package) => {
                update!(package {
                    name: name.to_owned(),
                    tagline: Some(tagline.to_owned()),
                    price_1m: prices[0],
                    price_3m: prices[1],
                    price_6m: prices[2],
                    price_12m: prices[3],
                    max_pages: quotas[0],
                    max_services: quotas[1],
                    max_products: quotas[2],
                    max_portfolios: quotas[3],
                    max_galleries: quotas[4],
                    max_testimonials: quotas[5],
                    max_articles: quotas[6],
                    max_sections: quotas[7],
                    features: Json(features),
                    is_active: true,
                    sort_order,
                })
                .await?;
            }
            None => {
                create!(Package {
                    slug: slug.to_owned(),
                    name: name.to_owned(),
                    tagline: Some(tagline.to_owned()),
                    price_1m: prices[0],
                    price_3m: prices[1],
                    price_6m: prices[2],
                    price_12m: prices[3],
                    max_pages: quotas[0],
                    max_services: quotas[1],
                    max_products: quotas[2],
                    max_portfolios: quotas[3],
                    max_galleries: quotas[4],
                    max_testimonials: quotas[5],
                    max_articles: quotas[6],
                    max_sections: quotas[7],
                    features: Json(features),
                    is_active: true,
                    sort_order,
                })
                .await?;
            }
        }
    }
    Ok(())
}

struct AddonSeed {
    slug: &'static str,
    name: &'static str,
    description: &'static str,
    category: AddonCategory,
    kind: AddonKind,
    quota_key: Option<&'static str>,
    quota_amount: i32,
    feature_key: Option<&'static str>,
    compatible: Option<Vec<&'static str>>,
    monthly: Option<u64>,
    yearly: Option<u64>,
    one_time: Option<u64>,
    sellable: bool,
}

async fn seed_addons() -> laravel::Result<()> {
    let all_packages = || Some(vec!["starter", "business", "professional"]);
    let addons: Vec<AddonSeed> = vec![
        // §7.1 Add-on konten
        AddonSeed {
            slug: "extra-page",
            name: "Extra Page",
            description: "Tambahan 5 halaman.",
            category: AddonCategory::Content,
            kind: AddonKind::Quota,
            quota_key: Some("pages"),
            quota_amount: 5,
            feature_key: None,
            compatible: all_packages(),
            monthly: Some(15_000),
            yearly: Some(150_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "extra-service",
            name: "Extra Service",
            description: "Tambahan 10 layanan.",
            category: AddonCategory::Content,
            kind: AddonKind::Quota,
            quota_key: Some("services"),
            quota_amount: 10,
            feature_key: None,
            compatible: all_packages(),
            monthly: Some(10_000),
            yearly: Some(100_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "extra-portfolio",
            name: "Extra Portfolio",
            description: "Tambahan 10 portofolio.",
            category: AddonCategory::Content,
            kind: AddonKind::Quota,
            quota_key: Some("portfolios"),
            quota_amount: 10,
            feature_key: None,
            compatible: all_packages(),
            monthly: Some(10_000),
            yearly: Some(100_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "extra-gallery",
            name: "Extra Gallery",
            description: "Tambahan 25 foto galeri.",
            category: AddonCategory::Content,
            kind: AddonKind::Quota,
            quota_key: Some("galleries"),
            quota_amount: 25,
            feature_key: None,
            compatible: all_packages(),
            monthly: Some(10_000),
            yearly: Some(100_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "extra-testimonial",
            name: "Extra Testimonial",
            description: "Tambahan 10 testimoni.",
            category: AddonCategory::Content,
            kind: AddonKind::Quota,
            quota_key: Some("testimonials"),
            quota_amount: 10,
            feature_key: None,
            compatible: all_packages(),
            monthly: Some(10_000),
            yearly: Some(100_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "extra-article",
            name: "Extra Article",
            description: "Tambahan 10 artikel.",
            category: AddonCategory::Content,
            kind: AddonKind::Quota,
            quota_key: Some("articles"),
            quota_amount: 10,
            feature_key: None,
            compatible: all_packages(),
            monthly: Some(15_000),
            yearly: Some(150_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "extra-section",
            name: "Extra Section",
            description: "Tambahan 3 section.",
            category: AddonCategory::Content,
            kind: AddonKind::Quota,
            quota_key: Some("sections"),
            quota_amount: 3,
            feature_key: None,
            compatible: all_packages(),
            monthly: Some(15_000),
            yearly: Some(150_000),
            one_time: None,
            sellable: true,
        },
        // §7.2 Add-on desain
        AddonSeed {
            slug: "premium-template",
            name: "Premium Template",
            description: "Akses seluruh template premium.",
            category: AddonCategory::Design,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("premium_template"),
            compatible: Some(vec!["starter", "business"]),
            monthly: Some(25_000),
            yearly: Some(250_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "custom-color",
            name: "Custom Color",
            description: "Atur warna utama dan sekunder website.",
            category: AddonCategory::Design,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("custom_color"),
            compatible: Some(vec!["starter"]),
            monthly: Some(10_000),
            yearly: Some(100_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "custom-font",
            name: "Custom Font",
            description: "Pilih font website dari daftar tersedia.",
            category: AddonCategory::Design,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("custom_font"),
            compatible: Some(vec!["starter"]),
            monthly: Some(10_000),
            yearly: Some(100_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "custom-banner",
            name: "Custom Banner",
            description: "Banner pengumuman kustom di bagian atas website.",
            category: AddonCategory::Design,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("custom_banner"),
            compatible: all_packages(),
            monthly: Some(15_000),
            yearly: Some(150_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "premium-hero",
            name: "Premium Hero Section",
            description: "Pengaturan hero section lebih lengkap.",
            category: AddonCategory::Design,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("premium_hero"),
            compatible: all_packages(),
            monthly: Some(15_000),
            yearly: Some(150_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "remove-branding",
            name: "Remove Branding",
            description: "Hapus branding platform dari website. Sudah termasuk di Professional.",
            category: AddonCategory::Design,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("remove_branding"),
            compatible: Some(vec!["starter", "business"]),
            monthly: Some(20_000),
            yearly: Some(200_000),
            one_time: None,
            sellable: true,
        },
        // §7.3 Add-on domain dan integrasi
        AddonSeed {
            slug: "custom-domain-starter",
            name: "Custom Domain untuk Starter",
            description: "Gunakan domain sendiri pada paket Starter. Biaya domain registrar terpisah.",
            category: AddonCategory::Domain,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("custom_domain"),
            compatible: Some(vec!["starter"]),
            monthly: Some(10_000),
            yearly: Some(100_000),
            one_time: None,
            sellable: true,
        },
        AddonSeed {
            slug: "domain-setup-assistance",
            name: "Domain Setup Assistance",
            description: "Bantuan penyiapan domain oleh tim Solvia.Nova.",
            category: AddonCategory::Domain,
            kind: AddonKind::OneTime,
            quota_key: None,
            quota_amount: 0,
            feature_key: None,
            compatible: all_packages(),
            monthly: None,
            yearly: None,
            one_time: Some(75_000),
            sellable: true,
        },
        AddonSeed {
            slug: "google-maps-setup",
            name: "Google Maps Setup",
            description: "Bantuan penyiapan Google Maps perusahaan.",
            category: AddonCategory::Domain,
            kind: AddonKind::OneTime,
            quota_key: None,
            quota_amount: 0,
            feature_key: None,
            compatible: all_packages(),
            monthly: None,
            yearly: None,
            one_time: Some(50_000),
            sellable: true,
        },
        // Phase 3 (§18): seeded inactive — not sold until implemented.
        AddonSeed {
            slug: "social-media-feed",
            name: "Social Media Feed",
            description: "Feed media sosial di website.",
            category: AddonCategory::Domain,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("social_feed"),
            compatible: all_packages(),
            monthly: Some(20_000),
            yearly: Some(200_000),
            one_time: None,
            sellable: false,
        },
        AddonSeed {
            slug: "contact-form-pro",
            name: "Contact Form Pro",
            description: "Formulir kontak lanjutan.",
            category: AddonCategory::Domain,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("contact_form_pro"),
            compatible: all_packages(),
            monthly: Some(15_000),
            yearly: Some(150_000),
            one_time: None,
            sellable: false,
        },
        AddonSeed {
            slug: "meta-pixel-setup",
            name: "Meta Pixel Setup",
            description: "Penyiapan Meta Pixel.",
            category: AddonCategory::Domain,
            kind: AddonKind::OneTime,
            quota_key: None,
            quota_amount: 0,
            feature_key: None,
            compatible: all_packages(),
            monthly: None,
            yearly: None,
            one_time: Some(100_000),
            sellable: false,
        },
        AddonSeed {
            slug: "lead-capture-form",
            name: "Lead Capture Form",
            description: "Formulir penangkap prospek.",
            category: AddonCategory::Domain,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("lead_capture"),
            compatible: all_packages(),
            monthly: Some(20_000),
            yearly: Some(200_000),
            one_time: None,
            sellable: false,
        },
        // §7.4 Add-on SEO (Phase 3 — seeded inactive)
        AddonSeed {
            slug: "seo-pro",
            name: "SEO Pro",
            description: "Fitur SEO lanjutan.",
            category: AddonCategory::Seo,
            kind: AddonKind::Feature,
            quota_key: None,
            quota_amount: 0,
            feature_key: Some("seo_pro"),
            compatible: all_packages(),
            monthly: Some(39_000),
            yearly: Some(390_000),
            one_time: None,
            sellable: false,
        },
        AddonSeed {
            slug: "seo-audit",
            name: "SEO Audit",
            description: "Audit SEO website.",
            category: AddonCategory::Seo,
            kind: AddonKind::OneTime,
            quota_key: None,
            quota_amount: 0,
            feature_key: None,
            compatible: all_packages(),
            monthly: None,
            yearly: None,
            one_time: Some(250_000),
            sellable: false,
        },
        AddonSeed {
            slug: "seo-setup",
            name: "SEO Setup",
            description: "Penyiapan SEO awal.",
            category: AddonCategory::Seo,
            kind: AddonKind::OneTime,
            quota_key: None,
            quota_amount: 0,
            feature_key: None,
            compatible: all_packages(),
            monthly: None,
            yearly: None,
            one_time: Some(150_000),
            sellable: false,
        },
        AddonSeed {
            slug: "gsc-setup",
            name: "Google Search Console Setup",
            description: "Penyiapan Google Search Console.",
            category: AddonCategory::Seo,
            kind: AddonKind::OneTime,
            quota_key: None,
            quota_amount: 0,
            feature_key: None,
            compatible: all_packages(),
            monthly: None,
            yearly: None,
            one_time: Some(100_000),
            sellable: false,
        },
        AddonSeed {
            slug: "ga-setup",
            name: "Google Analytics Setup",
            description: "Penyiapan Google Analytics.",
            category: AddonCategory::Seo,
            kind: AddonKind::OneTime,
            quota_key: None,
            quota_amount: 0,
            feature_key: None,
            compatible: all_packages(),
            monthly: None,
            yearly: None,
            one_time: Some(100_000),
            sellable: false,
        },
        AddonSeed {
            slug: "seo-article-optimization",
            name: "SEO Article Optimization",
            description: "Optimasi SEO per artikel.",
            category: AddonCategory::Seo,
            kind: AddonKind::OneTime,
            quota_key: None,
            quota_amount: 0,
            feature_key: None,
            compatible: all_packages(),
            monthly: None,
            yearly: None,
            one_time: Some(75_000),
            sellable: false,
        },
        AddonSeed {
            slug: "seo-consultation",
            name: "SEO Consultation",
            description: "Sesi konsultasi SEO.",
            category: AddonCategory::Seo,
            kind: AddonKind::OneTime,
            quota_key: None,
            quota_amount: 0,
            feature_key: None,
            compatible: all_packages(),
            monthly: None,
            yearly: None,
            one_time: Some(150_000),
            sellable: false,
        },
    ];

    for (index, seed) in addons.iter().enumerate() {
        let compatible = seed
            .compatible
            .clone()
            .map(|slugs| Json(slugs.into_iter().map(str::to_owned).collect::<Vec<_>>()));
        let existing = Addon::query().filter(Addon::slug.eq(seed.slug)).first().await?;
        match existing {
            Some(mut addon) => {
                update!(addon {
                    name: seed.name.to_owned(),
                    description: Some(seed.description.to_owned()),
                    category: seed.category,
                    kind: seed.kind,
                    quota_key: seed.quota_key.map(str::to_owned),
                    quota_amount: seed.quota_amount,
                    feature_key: seed.feature_key.map(str::to_owned),
                    compatible_package_slugs: compatible,
                    price_monthly: seed.monthly,
                    price_yearly: seed.yearly,
                    price_one_time: seed.one_time,
                    is_active: true,
                    is_sellable: seed.sellable,
                    sort_order: index as i32 * 10,
                })
                .await?;
            }
            None => {
                create!(Addon {
                    slug: seed.slug.to_owned(),
                    name: seed.name.to_owned(),
                    description: Some(seed.description.to_owned()),
                    category: seed.category,
                    kind: seed.kind,
                    quota_key: seed.quota_key.map(str::to_owned),
                    quota_amount: seed.quota_amount,
                    feature_key: seed.feature_key.map(str::to_owned),
                    compatible_package_slugs: compatible,
                    price_monthly: seed.monthly,
                    price_yearly: seed.yearly,
                    price_one_time: seed.one_time,
                    is_active: true,
                    is_sellable: seed.sellable,
                    sort_order: index as i32 * 10,
                })
                .await?;
            }
        }
    }
    Ok(())
}

async fn seed_templates() -> laravel::Result<()> {
    let templates: [(&str, &str, &str, TemplateTier, &str, &str, i32); 3] = [
        (
            "corporate",
            "Corporate",
            "Tampilan profesional klasik untuk perusahaan dan UMKM: hero biru, kartu layanan rapi, struktur jelas.",
            TemplateTier::Standard,
            "#1877F2",
            "#0B3D91",
            10,
        ),
        (
            "minimalist",
            "Company Profile Minimalist",
            "Bersih dan lapang: banyak ruang putih, tipografi besar, fokus pada isi.",
            TemplateTier::Standard,
            "#111827",
            "#374151",
            20,
        ),
        (
            "creative",
            "Creative Agency",
            "Berani dan ekspresif: gradasi warna, hero besar, cocok untuk agensi dan brand kreatif.",
            TemplateTier::Business,
            "#7C3AED",
            "#DB2777",
            30,
        ),
    ];

    for (slug, name, description, tier, primary, secondary, sort_order) in templates {
        let existing = WebsiteTemplate::query()
            .filter(WebsiteTemplate::slug.eq(slug))
            .first()
            .await?;
        match existing {
            Some(mut template) => {
                update!(template {
                    name: name.to_owned(),
                    description: Some(description.to_owned()),
                    tier,
                    default_primary_color: primary.to_owned(),
                    default_secondary_color: secondary.to_owned(),
                    is_active: true,
                    sort_order,
                })
                .await?;
            }
            None => {
                create!(WebsiteTemplate {
                    slug: slug.to_owned(),
                    name: name.to_owned(),
                    description: Some(description.to_owned()),
                    tier,
                    default_primary_color: primary.to_owned(),
                    default_secondary_color: secondary.to_owned(),
                    is_active: true,
                    sort_order,
                })
                .await?;
            }
        }
    }
    Ok(())
}

async fn seed_professional_services() -> laravel::Result<()> {
    let services: [(&str, &str, &str, u64, Option<&str>); 9] = [
        (
            "website-setup",
            "Website Setup",
            "Penyiapan awal website company profile Anda.",
            150_000,
            None,
        ),
        (
            "content-input",
            "Content Input maksimal 5 halaman",
            "Tim kami mengisikan konten hingga 5 halaman.",
            100_000,
            None,
        ),
        (
            "company-profile-writing",
            "Company Profile Writing",
            "Penulisan profil perusahaan profesional.",
            250_000,
            None,
        ),
        (
            "copywriting",
            "Copywriting",
            "Penulisan teks halaman website.",
            75_000,
            Some("Rp75.000/halaman"),
        ),
        (
            "custom-banner-design",
            "Custom Banner Design",
            "Desain banner kustom untuk website.",
            100_000,
            Some("Rp100.000/desain"),
        ),
        (
            "website-redesign",
            "Website Redesign",
            "Perancangan ulang tampilan website.",
            350_000,
            Some("Mulai Rp350.000"),
        ),
        (
            "seo-initial-setup",
            "SEO Initial Setup",
            "Penyiapan SEO awal website.",
            150_000,
            None,
        ),
        (
            "google-maps-setup-service",
            "Google Maps Setup",
            "Penyiapan Google Maps perusahaan.",
            50_000,
            None,
        ),
        (
            "domain-setup-service",
            "Domain Setup Assistance",
            "Bantuan penyiapan domain.",
            75_000,
            None,
        ),
    ];

    for (index, (slug, name, description, price, price_label)) in services.iter().enumerate() {
        let existing = ProfessionalService::query()
            .filter(ProfessionalService::slug.eq(*slug))
            .first()
            .await?;
        match existing {
            Some(mut service) => {
                update!(service {
                    name: name.to_string(),
                    description: Some(description.to_string()),
                    price: *price,
                    price_label: price_label.map(str::to_owned),
                    is_active: true,
                    sort_order: index as i32 * 10,
                })
                .await?;
            }
            None => {
                create!(ProfessionalService {
                    slug: slug.to_string(),
                    name: name.to_string(),
                    description: Some(description.to_string()),
                    price: *price,
                    price_label: price_label.map(str::to_owned),
                    is_active: true,
                    sort_order: index as i32 * 10,
                })
                .await?;
            }
        }
    }
    Ok(())
}

async fn seed_settings() -> laravel::Result<()> {
    for (key, value) in [
        ("trial_days", "7"),
        ("grace_days", "7"),
        ("invoice_due_days", "3"),
        ("retention_days", "90"),
        ("platform_name", "Nusantara Bisnis Digital"),
    ] {
        if settings::get(key).await?.is_none() {
            settings::set(key, value).await?;
        }
    }
    Ok(())
}
