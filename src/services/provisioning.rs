use laravel::model::create;
use laravel::prelude::*;

use crate::models::{Page, PageType, Section, SectionType, Tenant, User, Website, WebsiteTemplate};
use crate::services::billing;
use crate::services::slug;

pub struct RegistrationData {
    pub name: String,
    pub email: String,
    pub phone: String,
    pub company_name: String,
}

/// Create the tenant, website, default pages/sections, and trial for a
/// freshly registered Admin. Idempotent per user: an existing tenant is
/// returned as-is.
pub async fn provision_tenant(user: &User, company_name: &str, phone: Option<&str>) -> laravel::Result<Tenant> {
    if let Some(tenant) = Tenant::query()
        .filter(Tenant::owner_user_id.eq(user.id))
        .first()
        .await?
    {
        return Ok(tenant);
    }

    let tenant_slug = slug::unique_tenant_slug(company_name, None).await?;

    let tenant = create!(Tenant {
        owner_user_id: user.id,
        company_name: company_name.to_owned(),
        slug: tenant_slug,
        email: Some(user.email.clone()),
        phone: phone.map(str::to_owned),
        whatsapp: phone.map(str::to_owned),
        country: Some("Indonesia".to_owned()),
    })
    .await?;

    create_website_with_defaults(&tenant).await?;
    billing::start_trial(&tenant).await?;

    Ok(tenant)
}

pub async fn default_template() -> laravel::Result<WebsiteTemplate> {
    WebsiteTemplate::query()
        .filter(WebsiteTemplate::is_active.eq(true))
        .order_by(WebsiteTemplate::sort_order.asc())
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn create_website_with_defaults(tenant: &Tenant) -> laravel::Result<Website> {
    let template = default_template().await?;

    let website = create!(Website {
        tenant_id: tenant.id,
        template_id: template.id,
        font_family: "Inter".to_owned(),
        hero_title: Some(format!("Selamat Datang di {}", tenant.company_name)),
        hero_subtitle: Some(
            "Profil usaha, layanan, dan kontak resmi kami. Hubungi kami untuk informasi lebih lanjut.".to_owned(),
        ),
        hero_cta_label: Some("Hubungi Kami".to_owned()),
        hero_cta_url: Some("/kontak".to_owned()),
    })
    .await?;

    create_default_pages(tenant, &website).await?;

    Ok(website)
}

/// The spec page structure (§4.1) with Starter-friendly defaults:
/// Home, Tentang Kami, Layanan, Portofolio, Galeri, Testimoni, Kontak.
/// Artikel starts inactive because Starter has no article quota.
pub async fn create_default_pages(tenant: &Tenant, website: &Website) -> laravel::Result<()> {
    let pages: [(PageType, bool); 9] = [
        (PageType::Home, true),
        (PageType::About, true),
        (PageType::Services, true),
        (PageType::Products, false),
        // Default aktif dibatasi 5 halaman agar sesuai kuota Starter
        // (trial berjalan di tier Starter); sisanya draf nonaktif.
        (PageType::Portfolio, false),
        (PageType::Gallery, true),
        (PageType::Testimonials, false),
        (PageType::Articles, false),
        (PageType::Contact, true),
    ];

    for (index, (page_type, is_active)) in pages.into_iter().enumerate() {
        let page = create!(Page {
            tenant_id: tenant.id,
            website_id: website.id,
            r#type: page_type,
            title: page_type.label().to_owned(),
            slug: page_type.default_slug().to_owned(),
            sort_order: index as i32 * 10,
            is_active,
            is_indexable: true,
        })
        .await?;

        if page_type == PageType::Home {
            create_home_sections(tenant, &page).await?;
        }
    }

    Ok(())
}

async fn create_home_sections(tenant: &Tenant, home: &Page) -> laravel::Result<()> {
    let sections: [(SectionType, &str, &str); 8] = [
        (SectionType::Hero, "", ""),
        (
            SectionType::About,
            "Tentang Kami",
            "Kenali perusahaan kami lebih dekat.",
        ),
        (
            SectionType::Services,
            "Layanan Kami",
            "Layanan yang kami sediakan untuk pelanggan.",
        ),
        (
            SectionType::Products,
            "Produk Kami",
            "Produk yang kami sediakan untuk pelanggan.",
        ),
        (
            SectionType::Portfolio,
            "Portofolio",
            "Karya dan proyek yang telah kami selesaikan.",
        ),
        (
            SectionType::Gallery,
            "Galeri",
            "Dokumentasi kegiatan dan hasil kerja kami.",
        ),
        (
            SectionType::Testimonials,
            "Testimoni Pelanggan",
            "Apa kata pelanggan tentang kami.",
        ),
        (SectionType::Contact, "Hubungi Kami", "Kami siap membantu Anda."),
    ];

    for (index, (section_type, title, subtitle)) in sections.into_iter().enumerate() {
        create!(Section {
            tenant_id: tenant.id,
            page_id: home.id,
            r#type: section_type,
            title: if title.is_empty() { None } else { Some(title.to_owned()) },
            subtitle: if subtitle.is_empty() {
                None
            } else {
                Some(subtitle.to_owned())
            },
            sort_order: index as i32 * 10,
            is_active: true,
        })
        .await?;
    }

    Ok(())
}

pub async fn tenant_for_user(user: &User) -> laravel::Result<Option<Tenant>> {
    Tenant::query().filter(Tenant::owner_user_id.eq(user.id)).first().await
}

pub async fn website_for_tenant(tenant_id: u64) -> laravel::Result<Option<Website>> {
    Website::query().filter(Website::tenant_id.eq(tenant_id)).first().await
}
