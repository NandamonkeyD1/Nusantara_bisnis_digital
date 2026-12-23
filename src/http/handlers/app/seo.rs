use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, props};
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Page, User};
use crate::services::umkm;

use super::present;

pub async fn show(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let website = super::own_website(&tenant).await?;
    let template = super::own_template(&website).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    let pages = Page::query()
        .filter(Page::tenant_id.eq(tenant.id))
        .order_by(Page::sort_order)
        .get()
        .await?;

    let mut page_rows = Vec::new();
    for page in &pages {
        page_rows.push(present::page_props(page, &tenant, 0));
    }

    Ok(inertia::render(
        "App/Seo",
        props! {
            tenant => present::tenant_props(&tenant),
            website => present::website_props(&website, &template),
            pages => page_rows,
            entitlement => present::entitlement_props(&entitlement),
            sitemap_url => format!("{}/sitemap.xml", tenant.site_path()),
            robots_url => format!("{}/robots.txt", tenant.site_path()),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateForm {
    #[validate(max_length(190))]
    meta_title: Option<String>,
    #[validate(max_length(500))]
    meta_description: Option<String>,
    og_image: Option<UploadedFile>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

pub async fn update(auth: Authenticated<User>, Valid(form): Valid<UpdateForm>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut website = super::own_website(&tenant).await?;
    super::guard_editable(&tenant).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    // Gambar OG kustom adalah fitur open_graph: tanpa fitur itu
    // unggahan diabaikan dan nilai lama dipertahankan, sama seperti
    // field SEO per halaman di handler pages.
    let og_image_path = match form.og_image {
        Some(file) if entitlement.has_feature("open_graph") => {
            Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?)
        }
        _ => website.og_image_path.clone(),
    };

    update!(website {
        meta_title: clean(form.meta_title),
        meta_description: clean(form.meta_description),
        og_image_path,
    })
    .await?;

    super::back_with_flash("success", "Pengaturan SEO tersimpan.")
}
