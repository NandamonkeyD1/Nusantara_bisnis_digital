use laravel::auth::Authenticated;
use laravel::db::Json;
use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::http::handlers::app::present;
use crate::models::{Package, PackageFeatures, User};
use crate::services::slug;

fn back_with_flash(key: &str, message: &str) -> laravel::Result<Redirect> {
    laravel::inertia::flash(key, message)?;
    Ok(Redirect::back())
}

pub async fn index() -> laravel::Result<Response> {
    let packages = Package::query().order_by(Package::sort_order).get().await?;

    Ok(inertia::render(
        "SuperAdmin/Packages",
        props! {
            packages => packages.iter().map(present::package_props).collect::<Vec<_>>(),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct PackageForm {
    #[validate(required, max_length(120))]
    name: String,
    #[validate(max_length(255))]
    tagline: Option<String>,
    price_1m: u64,
    price_3m: u64,
    price_6m: u64,
    price_12m: u64,
    max_pages: i32,
    max_services: i32,
    max_products: i32,
    max_portfolios: i32,
    max_galleries: i32,
    max_testimonials: i32,
    max_articles: i32,
    max_sections: i32,
    #[serde(default)]
    custom_color: bool,
    #[serde(default)]
    custom_font: bool,
    #[serde(default)]
    custom_domain: bool,
    #[serde(default)]
    per_page_seo: bool,
    #[serde(default)]
    open_graph: bool,
    #[serde(default)]
    sitemap: bool,
    #[serde(default)]
    page_slug: bool,
    #[serde(default)]
    redirects: bool,
    #[serde(default)]
    remove_branding: bool,
    #[serde(default)]
    priority_support: bool,
    #[serde(default)]
    custom_banner: bool,
    #[serde(default)]
    premium_hero: bool,
    #[validate(max_length(20))]
    template_tier: String,
    #[serde(default)]
    is_active: bool,
    sort_order: Option<i32>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn features_from(form: &PackageForm) -> PackageFeatures {
    PackageFeatures {
        custom_color: form.custom_color,
        custom_font: form.custom_font,
        custom_domain: form.custom_domain,
        per_page_seo: form.per_page_seo,
        open_graph: form.open_graph,
        sitemap: form.sitemap,
        page_slug: form.page_slug,
        redirects: form.redirects,
        remove_branding: form.remove_branding,
        priority_support: form.priority_support,
        custom_banner: form.custom_banner,
        premium_hero: form.premium_hero,
        template_tier: match form.template_tier.as_str() {
            "business" => "business".to_owned(),
            "premium" => "premium".to_owned(),
            _ => "standard".to_owned(),
        },
    }
}

pub async fn store(_auth: Authenticated<User>, Valid(form): Valid<PackageForm>) -> laravel::Result<Redirect> {
    let package_slug = slug::slugify(&form.name);
    let exists = Package::query()
        .filter(Package::slug.eq(package_slug.clone()))
        .exists()
        .await?;
    if exists {
        return back_with_flash("error", "Paket dengan nama serupa sudah ada.");
    }

    create!(Package {
        slug: package_slug,
        name: form.name.trim().to_owned(),
        tagline: clean(form.tagline.clone()),
        price_1m: form.price_1m,
        price_3m: form.price_3m,
        price_6m: form.price_6m,
        price_12m: form.price_12m,
        max_pages: form.max_pages.max(0),
        max_services: form.max_services.max(0),
        max_products: form.max_products.max(0),
        max_portfolios: form.max_portfolios.max(0),
        max_galleries: form.max_galleries.max(0),
        max_testimonials: form.max_testimonials.max(0),
        max_articles: form.max_articles.max(0),
        max_sections: form.max_sections.max(0),
        features: Json(features_from(&form)),
        is_active: form.is_active,
        sort_order: form.sort_order.unwrap_or(0),
    })
    .await?;

    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash("success", "Paket ditambahkan.")
}

async fn find_package(id: u64) -> laravel::Result<Package> {
    Package::query()
        .filter(Package::id.eq(id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn update(
    _auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<PackageForm>,
) -> laravel::Result<Redirect> {
    let mut package = find_package(id).await?;

    update!(package {
        name: form.name.trim().to_owned(),
        tagline: clean(form.tagline.clone()),
        price_1m: form.price_1m,
        price_3m: form.price_3m,
        price_6m: form.price_6m,
        price_12m: form.price_12m,
        max_pages: form.max_pages.max(0),
        max_services: form.max_services.max(0),
        max_products: form.max_products.max(0),
        max_portfolios: form.max_portfolios.max(0),
        max_galleries: form.max_galleries.max(0),
        max_testimonials: form.max_testimonials.max(0),
        max_articles: form.max_articles.max(0),
        max_sections: form.max_sections.max(0),
        features: Json(features_from(&form)),
        is_active: form.is_active,
        sort_order: form.sort_order.unwrap_or(package.sort_order),
    })
    .await?;

    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash(
        "success",
        "Paket tersimpan. Harga baru berlaku untuk invoice berikutnya.",
    )
}

pub async fn destroy(_auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let mut package = find_package(id).await?;
    // Packages are never hard-deleted while subscriptions may reference
    // them; deactivating hides them from sale (spec §16).
    update!(package { is_active: false }).await?;
    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash("success", "Paket dinonaktifkan.")
}
