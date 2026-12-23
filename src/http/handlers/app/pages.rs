use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{Page, PageType, Section, SectionType, SiteRedirect, Tenant, User};
use crate::services::{entitlements, slug, umkm};

use super::present;

#[derive(Serialize)]
struct PageTypeOption {
    value: String,
    label: String,
}

#[derive(Serialize)]
struct SectionTypeOption {
    value: String,
    label: String,
}

pub async fn index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    let pages = Page::query()
        .filter(Page::tenant_id.eq(tenant.id))
        .order_by(Page::sort_order)
        .get()
        .await?;

    let mut page_rows = Vec::new();
    let mut section_rows = Vec::new();
    for page in &pages {
        let sections = Section::query()
            .filter(Section::page_id.eq(page.id))
            .order_by(Section::sort_order)
            .get()
            .await?;
        page_rows.push(present::page_props(page, &tenant, sections.len() as u64));
        for section in &sections {
            section_rows.push(present::section_props(section));
        }
    }

    let page_types = [
        PageType::Home,
        PageType::About,
        PageType::Services,
        PageType::Products,
        PageType::Portfolio,
        PageType::Gallery,
        PageType::Testimonials,
        PageType::Articles,
        PageType::Contact,
        PageType::Custom,
    ]
    .into_iter()
    .map(|kind| PageTypeOption {
        value: kind.value().to_owned(),
        label: kind.label().to_owned(),
    })
    .collect::<Vec<_>>();

    let section_types = [
        SectionType::Hero,
        SectionType::About,
        SectionType::Services,
        SectionType::Products,
        SectionType::Portfolio,
        SectionType::Gallery,
        SectionType::Testimonials,
        SectionType::Articles,
        SectionType::Contact,
        SectionType::Cta,
        SectionType::Stats,
        SectionType::Text,
    ]
    .into_iter()
    .map(|kind| SectionTypeOption {
        value: kind.value().to_owned(),
        label: kind.label().to_owned(),
    })
    .collect::<Vec<_>>();

    Ok(inertia::render(
        "App/Pages",
        props! {
            tenant => present::tenant_props(&tenant),
            pages => page_rows,
            sections => section_rows,
            page_types => page_types,
            section_types => section_types,
            entitlement => present::entitlement_props(&entitlement),
        },
    )
    .into_response())
}

async fn own_page(tenant: &Tenant, id: u64) -> laravel::Result<Page> {
    Page::query()
        .filter(Page::id.eq(id) & Page::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

async fn own_section(tenant: &Tenant, id: u64) -> laravel::Result<Section> {
    Section::query()
        .filter(Section::id.eq(id) & Section::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

#[laravel::input]
#[validate(authenticated)]
pub struct PageForm {
    #[validate(required, max_length(30))]
    r#type: String,
    #[validate(required, max_length(160))]
    title: String,
    #[validate(max_length(120))]
    slug: Option<String>,
    #[serde(default)]
    is_active: bool,
    #[serde(default)]
    is_indexable: bool,
    #[validate(max_length(190))]
    meta_title: Option<String>,
    #[validate(max_length(500))]
    meta_description: Option<String>,
    #[validate(max_length(190))]
    og_title: Option<String>,
    #[validate(max_length(500))]
    og_description: Option<String>,
    #[validate(max_length(5000))]
    body: Option<String>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn parse_page_type(value: &str) -> Option<PageType> {
    Some(match value {
        "home" => PageType::Home,
        "about" => PageType::About,
        "services" => PageType::Services,
        "products" => PageType::Products,
        "portfolio" => PageType::Portfolio,
        "gallery" => PageType::Gallery,
        "testimonials" => PageType::Testimonials,
        "articles" => PageType::Articles,
        "contact" => PageType::Contact,
        "custom" => PageType::Custom,
        _ => return None,
    })
}

fn parse_section_type(value: &str) -> Option<SectionType> {
    Some(match value {
        "hero" => SectionType::Hero,
        "about" => SectionType::About,
        "services" => SectionType::Services,
        "products" => SectionType::Products,
        "portfolio" => SectionType::Portfolio,
        "gallery" => SectionType::Gallery,
        "testimonials" => SectionType::Testimonials,
        "articles" => SectionType::Articles,
        "contact" => SectionType::Contact,
        "cta" => SectionType::Cta,
        "stats" => SectionType::Stats,
        "text" => SectionType::Text,
        _ => return None,
    })
}

async fn next_sort_order(tenant_id: u64) -> laravel::Result<i32> {
    let pages = Page::query().filter(Page::tenant_id.eq(tenant_id)).get().await?;
    Ok(pages.iter().map(|page| page.sort_order).max().unwrap_or(0) + 10)
}

pub async fn store_page(auth: Authenticated<User>, Valid(form): Valid<PageForm>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    // Kuota hanya untuk halaman aktif; membuat draf nonaktif selalu boleh.
    if form.is_active {
        match super::guard_quota(&tenant, "pages").await? {
            Ok(_) => {}
            Err(redirect) => return Ok(redirect),
        }
    } else {
        super::guard_editable(&tenant).await?;
    }

    let Some(kind) = parse_page_type(&form.r#type) else {
        return super::back_with_error("Tipe halaman tidak valid.");
    };

    let requested = clean(form.slug).unwrap_or_else(|| slug::slugify(&form.title));
    let page_slug = slug::unique_page_slug(tenant.id, &requested, None).await?;

    let website = super::own_website(&tenant).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    // Custom Open Graph text needs the open_graph feature; without it
    // the fields start empty and the basic OG preview applies.
    let og_title = if entitlement.has_feature("open_graph") {
        clean(form.og_title)
    } else {
        None
    };
    let og_description = if entitlement.has_feature("open_graph") {
        clean(form.og_description)
    } else {
        None
    };

    create!(Page {
        tenant_id: tenant.id,
        website_id: website.id,
        r#type: kind,
        title: form.title.trim().to_owned(),
        slug: page_slug,
        sort_order: next_sort_order(tenant.id).await?,
        is_active: form.is_active,
        is_indexable: form.is_indexable,
        meta_title: clean(form.meta_title),
        meta_description: clean(form.meta_description),
        og_title,
        og_description,
        body: clean(form.body),
    })
    .await?;

    super::back_with_flash("success", "Halaman ditambahkan.")
}

pub async fn update_page(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<PageForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut page = own_page(&tenant, id).await?;
    let entitlement = super::guard_editable(&tenant).await?;

    // Mengaktifkan halaman memakan kuota halaman aktif.
    if form.is_active && !page.is_active && entitlement.quota_left(&entitlement.usage, "pages") <= 0 {
        return super::back_with_error(&format!(
            "Kuota halaman aktif sudah penuh ({} dari {}). Nonaktifkan halaman lain, upgrade paket, atau beli add-on untuk mengaktifkan halaman ini.",
            entitlement.usage.pages, entitlement.quotas.pages
        ));
    }

    let old_slug = page.slug.clone();
    let requested = clean(form.slug).unwrap_or_else(|| old_slug.clone());
    let new_slug = if page.r#type == PageType::Home {
        String::new()
    } else {
        slug::unique_page_slug(tenant.id, &requested, Some(page.id)).await?
    };

    // Per-page SEO fields are gated by the per_page_seo feature (spec §3.2).
    let meta_title = if entitlement.has_feature("per_page_seo") {
        clean(form.meta_title)
    } else {
        page.meta_title.clone()
    };
    let meta_description = if entitlement.has_feature("per_page_seo") {
        clean(form.meta_description)
    } else {
        page.meta_description.clone()
    };

    // Custom Open Graph text is gated by the open_graph feature; the
    // basic OG preview stays automatic for every package.
    let og_title = if entitlement.has_feature("open_graph") {
        clean(form.og_title)
    } else {
        page.og_title.clone()
    };
    let og_description = if entitlement.has_feature("open_graph") {
        clean(form.og_description)
    } else {
        page.og_description.clone()
    };

    update!(page {
        title: form.title.trim().to_owned(),
        slug: new_slug.clone(),
        is_active: form.is_active,
        is_indexable: form.is_indexable,
        meta_title,
        meta_description,
        og_title,
        og_description,
        body: clean(form.body),
    })
    .await?;

    // Slug changed: keep the old URL alive with a 301 (spec §6.3).
    if !old_slug.is_empty() && old_slug != new_slug {
        let exists = SiteRedirect::query()
            .filter(SiteRedirect::tenant_id.eq(tenant.id) & SiteRedirect::from_path.eq(old_slug.clone()))
            .exists()
            .await?;
        if !exists {
            create!(SiteRedirect {
                tenant_id: tenant.id,
                from_path: old_slug,
                to_path: new_slug,
            })
            .await?;
        }
    }

    super::back_with_flash("success", "Halaman tersimpan.")
}

pub async fn destroy_page(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let page = own_page(&tenant, id).await?;
    super::guard_editable(&tenant).await?;

    if page.r#type == PageType::Home {
        return super::back_with_error("Halaman Beranda tidak dapat dihapus.");
    }
    for section in Section::query().filter(Section::page_id.eq(page.id)).get().await? {
        section.delete().await?;
    }
    page.delete().await?;
    super::back_with_flash("success", "Halaman dihapus.")
}

#[laravel::input]
#[validate(authenticated)]
pub struct MoveForm {
    #[validate(required, max_length(10))]
    direction: String,
}

async fn move_page_row(tenant: &Tenant, page_id: u64, direction: &str) -> laravel::Result<()> {
    let mut rows = Page::query()
        .filter(Page::tenant_id.eq(tenant.id))
        .order_by(Page::sort_order)
        .get()
        .await?;
    let Some(index) = rows.iter().position(|row| row.id == page_id) else {
        return Ok(());
    };
    let target = if direction == "up" { index.checked_sub(1) } else { index.checked_add(1) };
    let Some(target) = target.filter(|target| *target < rows.len()) else {
        return Ok(());
    };
    let current_order = rows[index].sort_order;
    let target_order = rows[target].sort_order;
    let (first, second) = if index < target {
        let (left, right) = rows.split_at_mut(target);
        (&mut left[index], &mut right[0])
    } else {
        let (left, right) = rows.split_at_mut(index);
        (&mut right[0], &mut left[target])
    };
    update!(first { sort_order: target_order }).await?;
    update!(second { sort_order: current_order }).await?;
    Ok(())
}

pub async fn move_page(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<MoveForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    own_page(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    move_page_row(&tenant, id, &form.direction).await?;
    super::back_with_flash("success", "Urutan halaman diperbarui.")
}

#[laravel::input]
#[validate(authenticated)]
pub struct SectionForm {
    #[validate(required, max_length(30))]
    r#type: String,
    #[validate(max_length(190))]
    title: Option<String>,
    #[validate(max_length(500))]
    subtitle: Option<String>,
    #[validate(max_length(10000))]
    body: Option<String>,
    #[serde(default)]
    is_active: bool,
    image: Option<UploadedFile>,
}

pub async fn store_section(
    auth: Authenticated<User>,
    Params(page_id): Params<u64>,
    Valid(form): Valid<SectionForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let page = own_page(&tenant, page_id).await?;
    let entitlement = match super::guard_quota(&tenant, "sections").await? {
        Ok(entitlement) => entitlement,
        Err(redirect) => return Ok(redirect),
    };

    let Some(kind) = parse_section_type(&form.r#type) else {
        return super::back_with_error("Tipe section tidak valid.");
    };

    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => None,
    };

    let sections = Section::query().filter(Section::page_id.eq(page.id)).get().await?;
    let sort_order = sections.iter().map(|section| section.sort_order).max().unwrap_or(0) + 10;

    create!(Section {
        tenant_id: tenant.id,
        page_id: page.id,
        r#type: kind,
        title: clean(form.title),
        subtitle: clean(form.subtitle),
        body: clean(form.body),
        image_path,
        sort_order,
        is_active: form.is_active,
    })
    .await?;

    super::back_with_flash("success", "Section ditambahkan.")
}

pub async fn update_section(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<SectionForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut section = own_section(&tenant, id).await?;
    super::guard_editable(&tenant).await?;

    let Some(kind) = parse_section_type(&form.r#type) else {
        return super::back_with_error("Tipe section tidak valid.");
    };

    let image_path = match form.image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => section.image_path.clone(),
    };

    update!(section {
        r#type: kind,
        title: clean(form.title),
        subtitle: clean(form.subtitle),
        body: clean(form.body),
        image_path,
        is_active: form.is_active,
    })
    .await?;

    super::back_with_flash("success", "Section tersimpan.")
}

pub async fn destroy_section(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let section = own_section(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    section.delete().await?;
    super::back_with_flash("success", "Section dihapus.")
}

pub async fn move_section(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<MoveForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let section = own_section(&tenant, id).await?;
    super::guard_editable(&tenant).await?;
    move_section_row(&tenant, section.page_id, id, &form.direction).await?;
    super::back_with_flash("success", "Urutan section diperbarui.")
}

async fn move_section_row(tenant: &Tenant, page_id: u64, section_id: u64, direction: &str) -> laravel::Result<()> {
    let mut rows = Section::query()
        .filter(Section::tenant_id.eq(tenant.id) & Section::page_id.eq(page_id))
        .order_by(Section::sort_order)
        .get()
        .await?;
    let Some(index) = rows.iter().position(|row| row.id == section_id) else {
        return Ok(());
    };
    let target = if direction == "up" { index.checked_sub(1) } else { index.checked_add(1) };
    let Some(target) = target.filter(|target| *target < rows.len()) else {
        return Ok(());
    };
    let current_order = rows[index].sort_order;
    let target_order = rows[target].sort_order;
    let (first, second) = if index < target {
        let (left, right) = rows.split_at_mut(target);
        (&mut left[index], &mut right[0])
    } else {
        let (left, right) = rows.split_at_mut(index);
        (&mut right[0], &mut left[target])
    };
    update!(first { sort_order: target_order }).await?;
    update!(second { sort_order: current_order }).await?;
    Ok(())
}
