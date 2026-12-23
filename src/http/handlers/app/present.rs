use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::Serialize;

use crate::models::{
    Addon, Article, Gallery, Invoice, InvoiceItem, Package, Page, Portfolio, Product, ProfessionalService, Section,
    Seminar, SeminarRegistration, Service, ServiceOrder, Subscription, Tenant, TenantAddon, Testimonial, Website,
    WebsiteTemplate,
};
use crate::services::entitlements::{self, Entitlement};
use crate::services::renderer;

pub fn storage_url(path: &str) -> String {
    format!("/storage/{path}")
}

fn opt_url(path: &Option<String>) -> Option<String> {
    path.as_deref().map(storage_url)
}

pub fn ts(value: &Timestamp) -> String {
    value.format("%Y-%m-%d %H:%M").to_string()
}

pub fn date(value: &Timestamp) -> String {
    value.format("%Y-%m-%d").to_string()
}

pub fn ots(value: &Option<Timestamp>) -> Option<String> {
    value.as_ref().map(ts)
}

pub fn odate(value: &Option<Timestamp>) -> Option<String> {
    value.as_ref().map(date)
}

#[derive(Serialize)]
pub struct TenantProps {
    pub id: u64,
    pub company_name: String,
    pub slug: String,
    pub site_path: String,
    pub logo_url: Option<String>,
    pub tagline: Option<String>,
    pub description: Option<String>,
    pub founded_year: Option<i32>,
    pub business_category: Option<String>,
    pub address: Option<String>,
    pub city: Option<String>,
    pub province: Option<String>,
    pub postal_code: Option<String>,
    pub country: Option<String>,
    pub phone: Option<String>,
    pub email: Option<String>,
    pub whatsapp: Option<String>,
    pub operating_hours: Option<String>,
    pub maps_url: Option<String>,
    pub photo_url: Option<String>,
    pub custom_domain: Option<String>,
    pub domain_verified: bool,
    pub status: String,
}

pub fn tenant_props(tenant: &Tenant) -> TenantProps {
    TenantProps {
        id: tenant.id,
        company_name: tenant.company_name.clone(),
        slug: tenant.slug.clone(),
        site_path: tenant.site_path(),
        logo_url: opt_url(&tenant.logo_path),
        tagline: tenant.tagline.clone(),
        description: tenant.description.clone(),
        founded_year: tenant.founded_year,
        business_category: tenant.business_category.clone(),
        address: tenant.address.clone(),
        city: tenant.city.clone(),
        province: tenant.province.clone(),
        postal_code: tenant.postal_code.clone(),
        country: tenant.country.clone(),
        phone: tenant.phone.clone(),
        email: tenant.email.clone(),
        whatsapp: tenant.whatsapp.clone(),
        operating_hours: tenant.operating_hours.clone(),
        maps_url: tenant.maps_url.clone(),
        photo_url: opt_url(&tenant.photo_path),
        custom_domain: tenant.custom_domain.clone(),
        domain_verified: tenant.domain_verified_at.is_some(),
        status: tenant.status.value().to_owned(),
    }
}

#[derive(Serialize)]
pub struct WebsiteProps {
    pub id: u64,
    pub template_id: u64,
    pub template_slug: String,
    pub is_published: bool,
    pub published_at: Option<String>,
    pub primary_color: Option<String>,
    pub secondary_color: Option<String>,
    pub resolved_primary_color: String,
    pub resolved_secondary_color: String,
    pub font_family: String,
    pub default_theme_mode: String,
    pub hero_title: Option<String>,
    pub hero_subtitle: Option<String>,
    pub hero_image_url: Option<String>,
    pub hero_cta_label: Option<String>,
    pub hero_cta_url: Option<String>,
    pub banner_text: Option<String>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub og_image_url: Option<String>,
}

pub fn website_props(website: &Website, template: &WebsiteTemplate) -> WebsiteProps {
    WebsiteProps {
        id: website.id,
        template_id: website.template_id,
        template_slug: template.slug.clone(),
        is_published: website.is_published,
        published_at: ots(&website.published_at),
        primary_color: website.primary_color.clone(),
        secondary_color: website.secondary_color.clone(),
        resolved_primary_color: website.resolved_primary_color(template),
        resolved_secondary_color: website.resolved_secondary_color(template),
        font_family: website.font_family.clone(),
        default_theme_mode: website.resolved_theme_mode().to_owned(),
        hero_title: website.hero_title.clone(),
        hero_subtitle: website.hero_subtitle.clone(),
        hero_image_url: opt_url(&website.hero_image_path),
        hero_cta_label: website.hero_cta_label.clone(),
        hero_cta_url: website.hero_cta_url.clone(),
        banner_text: website.banner_text.clone(),
        meta_title: website.meta_title.clone(),
        meta_description: website.meta_description.clone(),
        og_image_url: opt_url(&website.og_image_path),
    }
}

#[derive(Serialize, Clone)]
pub struct DemoItemProps {
    pub title: String,
    pub description: String,
    pub price: String,
}

#[derive(Serialize, Clone)]
pub struct DemoStatProps {
    pub value: String,
    pub label: String,
}

#[derive(Serialize, Clone)]
pub struct DemoTestimonialProps {
    pub quote: String,
    pub name: String,
}

/// Konten demo showcase landing: dibaca dari data tenant demo
/// Warung Makan Bu Siti agar mock dan situs tenant selalu sepakat;
/// konstanta warung_demo adalah cadangan bila tenant belum ada.
#[derive(Serialize, Clone)]
pub struct DemoProps {
    pub company_name: String,
    pub slug: String,
    pub site_path: String,
    pub domain: String,
    pub headline: String,
    pub subcopy: String,
    pub eyebrow: String,
    pub city: String,
    pub hours: String,
    pub address: String,
    pub rating_value: String,
    pub rating_label: String,
    pub menu: Vec<DemoItemProps>,
    pub services: Vec<DemoItemProps>,
    pub stats: Vec<DemoStatProps>,
    pub testimonial: DemoTestimonialProps,
}

fn demo_fallback() -> DemoProps {
    use crate::services::warung_demo as demo;
    let rating_total: u32 = demo::TESTIMONIALS.iter().map(|t| u32::from(t.rating)).sum();
    let rating_avg = f64::from(rating_total) / demo::TESTIMONIALS.len() as f64;
    let rating_value = format!("{rating_avg:.1}").replace('.', ",");
    DemoProps {
        company_name: demo::COMPANY_NAME.to_owned(),
        slug: demo::SLUG.to_owned(),
        site_path: format!("/s/{}", demo::SLUG),
        domain: format!("{}.id", demo::SLUG),
        headline: demo::HERO_TITLE.to_owned(),
        subcopy: demo::HERO_SUBTITLE.to_owned(),
        eyebrow: "Warung Makan — Salatiga".to_owned(),
        city: "Salatiga".to_owned(),
        hours: demo::OPERATING_HOURS.to_owned(),
        address: demo::ADDRESS_LINE.to_owned(),
        rating_label: format!("{rating_value} dari {} ulasan", demo::TESTIMONIALS.len()),
        rating_value,
        menu: demo::PRODUCTS
            .iter()
            .map(|item| DemoItemProps {
                title: item.name.to_owned(),
                description: item.description.to_owned(),
                price: item.price_label.to_owned(),
            })
            .collect(),
        services: demo::SERVICES
            .iter()
            .map(|item| DemoItemProps {
                title: item.name.to_owned(),
                description: item.description.to_owned(),
                price: String::new(),
            })
            .collect(),
        stats: vec![
            DemoStatProps { value: "17".to_owned(), label: "Tahun".to_owned() },
            DemoStatProps {
                value: format!("{rating_avg:.1}").replace('.', ","),
                label: "Rating".to_owned(),
            },
            DemoStatProps { value: demo::PRODUCTS.len().to_string(), label: "Menu".to_owned() },
            DemoStatProps { value: demo::TESTIMONIALS.len().to_string(), label: "Ulasan".to_owned() },
        ],
        testimonial: DemoTestimonialProps {
            quote: demo::TESTIMONIALS[0].comment.to_owned(),
            name: demo::TESTIMONIALS[0].name.to_owned(),
        },
    }
}

/// Gerbang publikasi demo: hanya website warung yang terbit yang
/// boleh mengisi showcase; belum terbit / tidak ada website berarti
/// konstanta cadangan (SF-5).
fn demo_published(is_published: Option<bool>) -> bool {
    is_published == Some(true)
}

/// Hasil query demo -> props landing. Error query tidak boleh
/// menjatuhkan landing (SF-5): catat lalu pakai konstanta.
fn demo_or_fallback(result: laravel::Result<DemoProps>) -> DemoProps {
    match result {
        Ok(props) => props,
        Err(error) => {
            tracing::error!(%error, "demo_props gagal; landing memakai konstanta demo");
            demo_fallback()
        }
    }
}

/// Props demo dari data tenant nyata; koleksi kosong jatuh ke
/// konstanta per koleksi agar mock tidak pernah tampil kosong.
/// Fungsi ini tidak pernah gagal: error query dan website warung
/// yang belum terbit sama-sama jatuh ke konstanta demo, jadi
/// landing tidak pernah 500 gara-gara showcase-nya.
pub async fn demo_props() -> DemoProps {
    demo_or_fallback(demo_props_from_tenant().await)
}

async fn demo_props_from_tenant() -> laravel::Result<DemoProps> {
    use crate::models::{Product, Service, Tenant, Testimonial, Website};
    use crate::services::warung_demo as demo;

    let fallback = demo_fallback();
    let Some(tenant) = Tenant::query().filter(Tenant::slug.eq(demo::SLUG)).first().await? else {
        return Ok(fallback);
    };
    let website = Website::query().filter(Website::tenant_id.eq(tenant.id)).first().await?;
    if !demo_published(website.as_ref().map(|site| site.is_published)) {
        return Ok(fallback);
    }
    let website = website.expect("website terbit terverifikasi di atas");
    let services = Service::query()
        .filter(Service::tenant_id.eq(tenant.id) & Service::is_active.eq(true))
        .order_by(Service::sort_order.asc())
        .get()
        .await?;
    let products = Product::query()
        .filter(Product::tenant_id.eq(tenant.id) & Product::is_active.eq(true))
        .order_by(Product::sort_order.asc())
        .get()
        .await?;
    let testimonials = Testimonial::query()
        .filter(Testimonial::tenant_id.eq(tenant.id) & Testimonial::is_published.eq(true))
        .order_by(Testimonial::sort_order.asc())
        .get()
        .await?;

    let headline = website
        .hero_title
        .clone()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| fallback.headline.clone());
    let subcopy = website
        .hero_subtitle
        .clone()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| fallback.subcopy.clone());
    let menu: Vec<DemoItemProps> = products
        .iter()
        .map(|item| DemoItemProps {
            title: item.name.clone(),
            description: item.description.clone().unwrap_or_default(),
            price: item.price_label.clone().unwrap_or_default(),
        })
        .collect();
    let service_items: Vec<DemoItemProps> = services
        .iter()
        .map(|item| DemoItemProps {
            title: item.name.clone(),
            description: item.description.clone().unwrap_or_default(),
            price: String::new(),
        })
        .collect();
    let (rating_value, rating_label) = if testimonials.is_empty() {
        (fallback.rating_value.clone(), fallback.rating_label.clone())
    } else {
        let total: u32 = testimonials.iter().map(|t| u32::from(t.rating.clamp(1, 5))).sum();
        let avg = f64::from(total) / testimonials.len() as f64;
        let value = format!("{avg:.1}").replace('.', ",");
        (value.clone(), format!("{value} dari {} ulasan", testimonials.len()))
    };
    let years = tenant
        .founded_year
        .map(|year| (laravel::now().format("%Y").parse::<i32>().unwrap_or(year) - year).max(0))
        .unwrap_or(17);
    let testimonial = testimonials
        .first()
        .map(|item| DemoTestimonialProps {
            quote: item.comment.clone(),
            name: item.name.clone(),
        })
        .unwrap_or_else(|| fallback.testimonial.clone());

    Ok(DemoProps {
        company_name: tenant.company_name.clone(),
        slug: tenant.slug.clone(),
        site_path: tenant.site_path(),
        domain: format!("{}.id", tenant.slug),
        headline,
        subcopy,
        eyebrow: format!(
            "{} — {}",
            tenant.business_category.clone().unwrap_or_else(|| "Warung Makan".to_owned()),
            tenant.city.clone().unwrap_or_else(|| "Salatiga".to_owned())
        ),
        city: tenant.city.clone().unwrap_or_else(|| "Salatiga".to_owned()),
        hours: tenant.operating_hours.clone().unwrap_or_else(|| fallback.hours.clone()),
        address: tenant.full_address().unwrap_or_else(|| fallback.address.clone()),
        rating_value: rating_value.clone(),
        rating_label,
        menu: if menu.is_empty() { fallback.menu.clone() } else { menu },
        services: if service_items.is_empty() { fallback.services.clone() } else { service_items },
        stats: vec![
            DemoStatProps { value: years.to_string(), label: "Tahun".to_owned() },
            DemoStatProps { value: rating_value, label: "Rating".to_owned() },
            DemoStatProps {
                value: if products.is_empty() { fallback.menu.len() } else { products.len() }.to_string(),
                label: "Menu".to_owned(),
            },
            DemoStatProps {
                value: if testimonials.is_empty() { fallback.stats[3].value.clone() } else { testimonials.len().to_string() },
                label: "Ulasan".to_owned(),
            },
        ],
        testimonial,
    })
}

#[derive(Serialize)]
pub struct TemplateProps {
    pub id: u64,
    pub slug: String,
    pub name: String,
    pub description: Option<String>,
    pub tier: String,
    pub tier_label: String,
    pub default_primary_color: String,
    pub default_secondary_color: String,
    pub is_active: bool,
    pub accessible: bool,
}

pub fn template_props(template: &WebsiteTemplate, entitlement: &Entitlement) -> TemplateProps {
    TemplateProps {
        id: template.id,
        slug: template.slug.clone(),
        name: template.name.clone(),
        description: template.description.clone(),
        tier: template.tier.value().to_owned(),
        tier_label: template.tier.label().to_owned(),
        default_primary_color: template.default_primary_color.clone(),
        default_secondary_color: template.default_secondary_color.clone(),
        is_active: template.is_active,
        accessible: template.tier <= entitlement.template_tier,
    }
}

#[derive(Serialize)]
pub struct QuotaRow {
    pub key: String,
    pub label: String,
    pub used: u64,
    pub limit: i32,
}

#[derive(Serialize)]
pub struct EntitlementProps {
    pub state: String,
    pub state_label: String,
    pub can_edit: bool,
    pub website_online: bool,
    pub package_name: Option<String>,
    pub package_slug: Option<String>,
    pub ends_at: Option<String>,
    pub trial_ends_at: Option<String>,
    pub quotas: Vec<QuotaRow>,
    pub features: Vec<String>,
    pub template_tier: String,
}

pub fn entitlement_props(entitlement: &Entitlement) -> EntitlementProps {
    let quotas = [
        ("pages", "Halaman", entitlement.usage.pages, entitlement.quotas.pages),
        (
            "services",
            "Layanan",
            entitlement.usage.services,
            entitlement.quotas.services,
        ),
        (
            "products",
            "Produk",
            entitlement.usage.products,
            entitlement.quotas.products,
        ),
        (
            "portfolios",
            "Portofolio",
            entitlement.usage.portfolios,
            entitlement.quotas.portfolios,
        ),
        (
            "galleries",
            "Galeri",
            entitlement.usage.galleries,
            entitlement.quotas.galleries,
        ),
        (
            "testimonials",
            "Testimoni",
            entitlement.usage.testimonials,
            entitlement.quotas.testimonials,
        ),
        (
            "articles",
            "Artikel",
            entitlement.usage.articles,
            entitlement.quotas.articles,
        ),
        (
            "sections",
            "Section",
            entitlement.usage.sections,
            entitlement.quotas.sections,
        ),
    ]
    .into_iter()
    .map(|(key, label, used, limit)| QuotaRow {
        key: key.to_owned(),
        label: label.to_owned(),
        used: used.max(0) as u64,
        limit,
    })
    .collect();

    EntitlementProps {
        state: entitlement.state.value().to_owned(),
        state_label: entitlement.state.label().to_owned(),
        can_edit: entitlement.state.can_edit(),
        website_online: entitlement.state.website_online(),
        package_name: entitlement.package.as_ref().map(|package| package.name.clone()),
        package_slug: entitlement.package.as_ref().map(|package| package.slug.clone()),
        ends_at: entitlement
            .subscription
            .as_ref()
            .map(|subscription| date(&subscription.ends_at)),
        trial_ends_at: entitlement
            .subscription
            .as_ref()
            .and_then(|subscription| odate(&subscription.trial_ends_at)),
        quotas,
        features: entitlement.features.clone(),
        template_tier: entitlement.template_tier.value().to_owned(),
    }
}

#[derive(Serialize)]
pub struct PackageProps {
    pub id: u64,
    pub slug: String,
    pub name: String,
    pub tagline: Option<String>,
    pub price_1m: u64,
    pub price_3m: u64,
    pub price_6m: u64,
    pub price_12m: u64,
    pub price_1m_label: String,
    pub price_3m_label: String,
    pub price_6m_label: String,
    pub price_12m_label: String,
    pub max_pages: i32,
    pub max_services: i32,
    pub max_products: i32,
    pub max_portfolios: i32,
    pub max_galleries: i32,
    pub max_testimonials: i32,
    pub max_articles: i32,
    pub max_sections: i32,
    pub features: Vec<String>,
    pub feature_flags: serde_json::Value,
    pub is_active: bool,
    pub sort_order: i32,
}

pub fn package_props(package: &Package) -> PackageProps {
    let mut flags = package.feature_set();
    // Data lama bisa menyimpan template_tier kosong; tier terendah
    // adalah "standard" (sel kosong di tabel perbandingan = bug).
    if flags.template_tier.trim().is_empty() {
        flags.template_tier = "standard".to_owned();
    }
    let mut features = vec![
        "1 website + subdomain".to_owned(),
        format!("Maks. {} halaman", package.max_pages),
        format!("Maks. {} layanan", package.max_services),
        format!("Maks. {} produk", package.max_products),
        format!("Maks. {} portofolio", package.max_portfolios),
        format!("Maks. {} foto galeri", package.max_galleries),
        "Tombol WhatsApp + Google Maps".to_owned(),
        "SEO Basic".to_owned(),
    ];
    if package.max_testimonials > 0 {
        features.push(format!("Maks. {} testimoni", package.max_testimonials));
    }
    if package.max_articles > 0 {
        features.push(format!("Maks. {} artikel", package.max_articles));
    }
    if flags.custom_color {
        features.push("Warna website kustom".to_owned());
    }
    if flags.custom_font {
        features.push("Font website kustom".to_owned());
    }
    if flags.custom_domain {
        features.push("Custom domain".to_owned());
    }
    if flags.open_graph {
        features.push("Open Graph kustom per halaman".to_owned());
    }
    if flags.sitemap {
        features.push("Sitemap otomatis".to_owned());
    }
    if flags.page_slug {
        features.push("Slug halaman kustom".to_owned());
    }
    if flags.per_page_seo {
        features.push("SEO per halaman".to_owned());
    }
    if flags.redirects {
        features.push("Redirect URL 301".to_owned());
    }
    if flags.remove_branding {
        features.push("Tanpa branding platform".to_owned());
    }
    if flags.priority_support {
        features.push("Bantuan prioritas".to_owned());
    }
    if flags.template_tier == "premium" {
        features.push("Semua template".to_owned());
    } else if flags.template_tier == "business" {
        features.push("Template standar + bisnis".to_owned());
    } else {
        features.push("Template standar".to_owned());
    }

    PackageProps {
        id: package.id,
        slug: package.slug.clone(),
        name: package.name.clone(),
        tagline: package.tagline.clone(),
        price_1m: package.price_1m,
        price_3m: package.price_3m,
        price_6m: package.price_6m,
        price_12m: package.price_12m,
        price_1m_label: entitlements::format_rupiah(package.price_1m),
        price_3m_label: entitlements::format_rupiah(package.price_3m),
        price_6m_label: entitlements::format_rupiah(package.price_6m),
        price_12m_label: entitlements::format_rupiah(package.price_12m),
        max_pages: package.max_pages,
        max_services: package.max_services,
        max_products: package.max_products,
        max_portfolios: package.max_portfolios,
        max_galleries: package.max_galleries,
        max_testimonials: package.max_testimonials,
        max_articles: package.max_articles,
        max_sections: package.max_sections,
        features,
        feature_flags: serde_json::to_value(&flags).unwrap_or(serde_json::Value::Null),
        is_active: package.is_active,
        sort_order: package.sort_order,
    }
}

#[derive(Serialize)]
pub struct AddonProps {
    pub id: u64,
    pub slug: String,
    pub name: String,
    pub description: Option<String>,
    pub category: String,
    pub category_label: String,
    pub kind: String,
    pub quota_key: Option<String>,
    pub quota_amount: i32,
    pub feature_key: Option<String>,
    pub compatible_package_slugs: Option<Vec<String>>,
    pub price_monthly: Option<u64>,
    pub price_yearly: Option<u64>,
    pub price_one_time: Option<u64>,
    pub price_monthly_label: Option<String>,
    pub price_yearly_label: Option<String>,
    pub price_one_time_label: Option<String>,
    pub is_active: bool,
    pub is_sellable: bool,
    pub sort_order: i32,
}

pub fn addon_props(addon: &Addon) -> AddonProps {
    AddonProps {
        id: addon.id,
        slug: addon.slug.clone(),
        name: addon.name.clone(),
        description: addon.description.clone(),
        category: addon.category.value().to_owned(),
        category_label: addon.category.label().to_owned(),
        kind: addon.kind.value().to_owned(),
        quota_key: addon.quota_key.clone(),
        quota_amount: addon.quota_amount,
        feature_key: addon.feature_key.clone(),
        compatible_package_slugs: addon.compatible_package_slugs.as_ref().map(|slugs| (**slugs).clone()),
        price_monthly: addon.price_monthly,
        price_yearly: addon.price_yearly,
        price_one_time: addon.price_one_time,
        price_monthly_label: addon.price_monthly.map(entitlements::format_rupiah),
        price_yearly_label: addon.price_yearly.map(entitlements::format_rupiah),
        price_one_time_label: addon.price_one_time.map(entitlements::format_rupiah),
        is_active: addon.is_active,
        is_sellable: addon.is_sellable,
        sort_order: addon.sort_order,
    }
}

#[derive(Serialize)]
pub struct TenantAddonProps {
    pub id: u64,
    pub addon_name: String,
    pub starts_at: Option<String>,
    pub ends_at: Option<String>,
    pub is_active: bool,
}

pub fn tenant_addon_props(tenant_addon: &TenantAddon, addon: &Addon) -> TenantAddonProps {
    TenantAddonProps {
        id: tenant_addon.id,
        addon_name: addon.name.clone(),
        starts_at: Some(date(&tenant_addon.starts_at)),
        ends_at: odate(&tenant_addon.ends_at),
        is_active: tenant_addon.is_active_at(laravel::now().timestamp()),
    }
}

#[derive(Serialize)]
pub struct SubscriptionProps {
    pub id: u64,
    pub package_name: String,
    pub status: String,
    pub status_label: String,
    pub source: String,
    pub period_months: i32,
    pub price_snapshot: u64,
    pub price_label: String,
    pub starts_at: Option<String>,
    pub ends_at: Option<String>,
    pub trial_ends_at: Option<String>,
    pub trial_credit_days: i32,
}

pub fn subscription_props(subscription: &Subscription, package_name: &str) -> SubscriptionProps {
    let effective = subscription.effective_status(laravel::now().timestamp());
    SubscriptionProps {
        id: subscription.id,
        package_name: package_name.to_owned(),
        status: effective.value().to_owned(),
        status_label: effective.label().to_owned(),
        source: subscription.source.value().to_owned(),
        period_months: subscription.period_months,
        price_snapshot: subscription.price_snapshot,
        price_label: entitlements::format_rupiah(subscription.price_snapshot),
        starts_at: Some(date(&subscription.starts_at)),
        ends_at: Some(date(&subscription.ends_at)),
        trial_ends_at: odate(&subscription.trial_ends_at),
        trial_credit_days: subscription.trial_credit_days,
    }
}

#[derive(Serialize)]
pub struct InvoiceItemProps {
    pub id: u64,
    pub kind: String,
    pub description: String,
    pub quantity: i32,
    pub period_months: i32,
    pub unit_price: u64,
    pub unit_price_label: String,
    pub total: u64,
    pub total_label: String,
}

pub fn invoice_item_props(item: &InvoiceItem) -> InvoiceItemProps {
    InvoiceItemProps {
        id: item.id,
        kind: item.kind.value().to_owned(),
        description: item.label.clone(),
        quantity: item.qty,
        period_months: item.period_months,
        unit_price: item.unit_price,
        unit_price_label: entitlements::format_rupiah(item.unit_price),
        total: item.amount,
        total_label: entitlements::format_rupiah(item.amount),
    }
}

#[derive(Serialize)]
pub struct InvoiceProps {
    pub id: u64,
    pub number: String,
    pub status: String,
    pub status_label: String,
    pub total: u64,
    pub total_label: String,
    pub due_at: Option<String>,
    pub proof_url: Option<String>,
    pub proof_is_image: bool,
    pub rejection_reason: Option<String>,
    pub verified_at: Option<String>,
    pub created_at: Option<String>,
    pub company_name: Option<String>,
    pub trial_credit_days: i32,
    pub items: Vec<InvoiceItemProps>,
}

pub fn invoice_props(invoice: &Invoice, items: &[InvoiceItem], company_name: Option<String>) -> InvoiceProps {
    let effective = invoice.effective_status(laravel::now().timestamp());
    InvoiceProps {
        id: invoice.id,
        number: invoice.number.clone(),
        status: effective.value().to_owned(),
        status_label: effective.label().to_owned(),
        total: invoice.total,
        total_label: entitlements::format_rupiah(invoice.total),
        due_at: odate(&invoice.due_at),
        proof_url: invoice
            .proof_path
            .as_ref()
            .map(|_| format!("/proofs/invoice/{}", invoice.id)),
        proof_is_image: invoice
            .proof_path
            .as_deref()
            .map(|path| {
                let lower = path.to_lowercase();
                [".png", ".jpg", ".jpeg", ".webp", ".gif"]
                    .iter()
                    .any(|ext| lower.ends_with(ext))
            })
            .unwrap_or(false),
        rejection_reason: invoice.rejection_reason.clone(),
        verified_at: ots(&invoice.verified_at),
        created_at: Some(ts(&invoice.created_at)),
        company_name,
        trial_credit_days: invoice.trial_credit_days,
        items: items.iter().map(invoice_item_props).collect(),
    }
}

#[derive(Serialize)]
pub struct ProfessionalServiceProps {
    pub id: u64,
    pub slug: String,
    pub name: String,
    pub description: Option<String>,
    pub price: u64,
    pub price_label: String,
    pub is_active: bool,
}

pub fn professional_service_props(service: &ProfessionalService) -> ProfessionalServiceProps {
    ProfessionalServiceProps {
        id: service.id,
        slug: service.slug.clone(),
        name: service.name.clone(),
        description: service.description.clone(),
        price: service.price,
        price_label: service
            .price_label
            .clone()
            .unwrap_or_else(|| entitlements::format_rupiah(service.price)),
        is_active: service.is_active,
    }
}

#[derive(Serialize)]
pub struct ServiceOrderProps {
    pub id: u64,
    pub service_name: String,
    pub status: String,
    pub status_label: String,
    pub notes: Option<String>,
    pub created_at: Option<String>,
}

pub fn service_order_props(order: &ServiceOrder, service_name: &str) -> ServiceOrderProps {
    ServiceOrderProps {
        id: order.id,
        service_name: service_name.to_owned(),
        status: order.status.value().to_owned(),
        status_label: order.status.label().to_owned(),
        notes: order.notes.clone(),
        created_at: Some(ts(&order.created_at)),
    }
}

#[derive(Serialize)]
pub struct PageProps {
    pub id: u64,
    pub r#type: String,
    pub type_label: String,
    pub title: String,
    pub slug: String,
    pub path: String,
    pub sort_order: i32,
    pub is_active: bool,
    pub is_indexable: bool,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub og_title: Option<String>,
    pub og_description: Option<String>,
    pub body: Option<String>,
    pub section_count: u64,
}

pub fn page_props(page: &Page, tenant: &Tenant, section_count: u64) -> PageProps {
    PageProps {
        id: page.id,
        r#type: page.r#type.value().to_owned(),
        type_label: page.r#type.label().to_owned(),
        title: page.title.clone(),
        slug: page.slug.clone(),
        path: renderer::LinkBase::subdomain(tenant).page_path(page),
        sort_order: page.sort_order,
        is_active: page.is_active,
        is_indexable: page.is_indexable,
        meta_title: page.meta_title.clone(),
        meta_description: page.meta_description.clone(),
        og_title: page.og_title.clone(),
        og_description: page.og_description.clone(),
        body: page.body.clone(),
        section_count,
    }
}

#[derive(Serialize)]
pub struct SectionProps {
    pub id: u64,
    pub page_id: u64,
    pub r#type: String,
    pub type_label: String,
    pub title: Option<String>,
    pub subtitle: Option<String>,
    pub body: Option<String>,
    pub image_url: Option<String>,
    pub sort_order: i32,
    pub is_active: bool,
}

pub fn section_props(section: &Section) -> SectionProps {
    SectionProps {
        id: section.id,
        page_id: section.page_id,
        r#type: section.r#type.value().to_owned(),
        type_label: section.r#type.label().to_owned(),
        title: section.title.clone(),
        subtitle: section.subtitle.clone(),
        body: section.body.clone(),
        image_url: opt_url(&section.image_path),
        sort_order: section.sort_order,
        is_active: section.is_active,
    }
}

#[derive(Serialize)]
pub struct ServiceProps {
    pub id: u64,
    pub name: String,
    pub description: Option<String>,
    pub image_url: Option<String>,
    pub sort_order: i32,
    pub is_active: bool,
}

pub fn service_props(service: &Service) -> ServiceProps {
    ServiceProps {
        id: service.id,
        name: service.name.clone(),
        description: service.description.clone(),
        image_url: opt_url(&service.image_path),
        sort_order: service.sort_order,
        is_active: service.is_active,
    }
}

#[derive(Serialize)]
pub struct ProductProps {
    pub id: u64,
    pub name: String,
    pub description: Option<String>,
    pub image_url: Option<String>,
    pub category: Option<String>,
    pub price_label: Option<String>,
    pub sort_order: i32,
    pub is_active: bool,
}

pub fn product_props(product: &Product) -> ProductProps {
    ProductProps {
        id: product.id,
        name: product.name.clone(),
        description: product.description.clone(),
        image_url: opt_url(&product.image_path),
        category: product.category.clone(),
        price_label: product.price_label.clone(),
        sort_order: product.sort_order,
        is_active: product.is_active,
    }
}

#[derive(Serialize)]
pub struct PortfolioProps {
    pub id: u64,
    pub title: String,
    pub description: Option<String>,
    pub image_url: Option<String>,
    pub category: Option<String>,
    pub sort_order: i32,
    pub is_active: bool,
}

pub fn portfolio_props(portfolio: &Portfolio) -> PortfolioProps {
    PortfolioProps {
        id: portfolio.id,
        title: portfolio.name.clone(),
        description: portfolio.description.clone(),
        image_url: opt_url(&portfolio.image_path),
        category: portfolio.category.clone(),
        sort_order: portfolio.sort_order,
        is_active: portfolio.is_active,
    }
}

#[derive(Serialize)]
pub struct GalleryProps {
    pub id: u64,
    pub image_url: String,
    pub title: Option<String>,
    pub alt_text: Option<String>,
    pub sort_order: i32,
}

pub fn gallery_props(gallery: &Gallery) -> GalleryProps {
    GalleryProps {
        id: gallery.id,
        image_url: storage_url(&gallery.image_path),
        title: gallery.title.clone(),
        alt_text: gallery.alt_text.clone(),
        sort_order: gallery.sort_order,
    }
}

#[derive(Serialize)]
pub struct TestimonialProps {
    pub id: u64,
    pub name: String,
    pub content: String,
    pub rating: i32,
    pub photo_url: Option<String>,
    pub sort_order: i32,
    pub is_published: bool,
}

pub fn testimonial_props(testimonial: &Testimonial) -> TestimonialProps {
    TestimonialProps {
        id: testimonial.id,
        name: testimonial.name.clone(),
        content: testimonial.comment.clone(),
        rating: testimonial.rating as i32,
        photo_url: opt_url(&testimonial.photo_path),
        sort_order: testimonial.sort_order,
        is_published: testimonial.is_published,
    }
}

#[derive(Serialize)]
pub struct ArticleProps {
    pub id: u64,
    pub title: String,
    pub slug: String,
    pub excerpt: Option<String>,
    pub body: String,
    pub image_url: Option<String>,
    pub meta_title: Option<String>,
    pub meta_description: Option<String>,
    pub is_published: bool,
    pub published_at: Option<String>,
    pub created_at: Option<String>,
}

pub fn article_props(article: &Article) -> ArticleProps {
    ArticleProps {
        id: article.id,
        title: article.title.clone(),
        slug: article.slug.clone(),
        excerpt: article.excerpt.clone(),
        body: article.body.clone().unwrap_or_default(),
        image_url: opt_url(&article.image_path),
        meta_title: article.meta_title.clone(),
        meta_description: article.meta_description.clone(),
        is_published: article.is_published,
        published_at: ots(&article.published_at),
        created_at: Some(ts(&article.created_at)),
    }
}

#[derive(Serialize)]
pub struct SeminarProps {
    pub id: u64,
    pub title: String,
    pub description: Option<String>,
    pub location: Option<String>,
    pub starts_at: String,
    pub ends_at: Option<String>,
    pub quota: i32,
    pub is_open: bool,
    pub registered_count: u64,
    pub remaining: u64,
    pub is_full: bool,
}

pub fn seminar_props(seminar: &Seminar, registered_count: u64) -> SeminarProps {
    SeminarProps {
        id: seminar.id,
        title: seminar.title.clone(),
        description: seminar.description.clone(),
        location: seminar.location.clone(),
        starts_at: crate::services::seminar::iso(&seminar.starts_at),
        ends_at: seminar.ends_at.as_ref().map(crate::services::seminar::iso),
        quota: seminar.quota,
        is_open: seminar.is_open,
        registered_count,
        remaining: seminar.remaining(registered_count),
        is_full: seminar.is_full(registered_count),
    }
}

#[derive(Serialize)]
pub struct SeminarRegistrationProps {
    pub id: u64,
    pub seminar_id: u64,
    pub name: String,
    pub business_name: String,
    pub address: String,
    pub whatsapp: String,
    pub email: String,
    pub created_at: String,
}

pub fn seminar_registration_props(registration: &SeminarRegistration) -> SeminarRegistrationProps {
    SeminarRegistrationProps {
        id: registration.id,
        seminar_id: registration.seminar_id,
        name: registration.name.clone(),
        business_name: registration.business_name.clone(),
        address: registration.address.clone(),
        whatsapp: registration.whatsapp.clone(),
        email: registration.email.clone(),
        created_at: ts(&registration.created_at),
    }
}

#[derive(Serialize)]
pub struct SeminarSettingsProps {
    pub seminar_enabled: bool,
    pub seminar_bubble_enabled: bool,
    pub seminar_bubble_label: String,
}

pub fn seminar_settings_props(website: &Website) -> SeminarSettingsProps {
    SeminarSettingsProps {
        seminar_enabled: website.seminar_enabled,
        seminar_bubble_enabled: website.seminar_bubble_enabled,
        seminar_bubble_label: website.seminar_bubble_label.clone(),
    }
}

#[cfg(test)]
mod tests {
    use super::{demo_fallback, demo_or_fallback, demo_published};

    #[test]
    fn demo_error_falls_back_to_constants() {
        // SF-5: error query demo tidak boleh menjadi 500 landing.
        let props = demo_or_fallback(Err(laravel::abort(500)));
        let fallback = demo_fallback();
        assert_eq!(props.company_name, fallback.company_name);
        assert_eq!(props.headline, fallback.headline);
        assert_eq!(props.menu.len(), fallback.menu.len());
    }

    #[test]
    fn demo_ok_passes_through() {
        let mut live = demo_fallback();
        live.headline = "Judul dari tenant".to_owned();
        let props = demo_or_fallback(Ok(live));
        assert_eq!(props.headline, "Judul dari tenant");
    }

    #[test]
    fn demo_published_gate() {
        assert!(demo_published(Some(true)));
        assert!(!demo_published(Some(false)));
        assert!(!demo_published(None));
    }
}
