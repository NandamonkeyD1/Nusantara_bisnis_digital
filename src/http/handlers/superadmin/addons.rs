use laravel::auth::Authenticated;
use laravel::db::Json;
use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::http::handlers::app::present;
use crate::models::{Addon, AddonCategory, AddonKind, Package, User};
use crate::services::slug;

fn back_with_flash(key: &str, message: &str) -> laravel::Result<Redirect> {
    laravel::inertia::flash(key, message)?;
    Ok(Redirect::back())
}

pub async fn index() -> laravel::Result<Response> {
    let addons = Addon::query().order_by(Addon::sort_order).get().await?;
    let packages = Package::query().order_by(Package::sort_order).get().await?;

    Ok(inertia::render(
        "SuperAdmin/Addons",
        props! {
            addons => addons.iter().map(present::addon_props).collect::<Vec<_>>(),
            packages => packages.iter().map(present::package_props).collect::<Vec<_>>(),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct AddonForm {
    #[validate(required, max_length(160))]
    name: String,
    #[validate(max_length(500))]
    description: Option<String>,
    #[validate(required, max_length(20))]
    category: String,
    #[validate(required, max_length(20))]
    kind: String,
    #[validate(max_length(40))]
    quota_key: Option<String>,
    quota_amount: Option<i32>,
    #[validate(max_length(60))]
    feature_key: Option<String>,
    #[serde(default)]
    compatible_package_slugs: Vec<String>,
    price_monthly: Option<u64>,
    price_yearly: Option<u64>,
    price_one_time: Option<u64>,
    #[serde(default)]
    is_active: bool,
    #[serde(default)]
    is_sellable: bool,
    sort_order: Option<i32>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn parse_category(value: &str) -> Option<AddonCategory> {
    Some(match value {
        "content" => AddonCategory::Content,
        "design" => AddonCategory::Design,
        "domain" => AddonCategory::Domain,
        "seo" => AddonCategory::Seo,
        _ => return None,
    })
}

fn parse_kind(value: &str) -> Option<AddonKind> {
    Some(match value {
        "quota" => AddonKind::Quota,
        "feature" => AddonKind::Feature,
        "one_time" => AddonKind::OneTime,
        _ => return None,
    })
}

pub async fn store(_auth: Authenticated<User>, Valid(form): Valid<AddonForm>) -> laravel::Result<Redirect> {
    let (Some(category), Some(kind)) = (parse_category(&form.category), parse_kind(&form.kind)) else {
        return back_with_flash("error", "Kategori atau jenis add-on tidak valid.");
    };

    let addon_slug = slug::slugify(&form.name);
    if Addon::query().filter(Addon::slug.eq(addon_slug.clone())).exists().await? {
        return back_with_flash("error", "Add-on dengan nama serupa sudah ada.");
    }

    create!(Addon {
        slug: addon_slug,
        name: form.name.trim().to_owned(),
        description: clean(form.description.clone()),
        category,
        kind,
        quota_key: clean(form.quota_key.clone()),
        quota_amount: form.quota_amount.unwrap_or(0).max(0),
        feature_key: clean(form.feature_key.clone()),
        compatible_package_slugs: if form.compatible_package_slugs.is_empty() {
            None
        } else {
            Some(Json(form.compatible_package_slugs.clone()))
        },
        price_monthly: form.price_monthly,
        price_yearly: form.price_yearly,
        price_one_time: form.price_one_time,
        is_active: form.is_active,
        is_sellable: form.is_sellable,
        sort_order: form.sort_order.unwrap_or(0),
    })
    .await?;

    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash("success", "Add-on ditambahkan.")
}

async fn find_addon(id: u64) -> laravel::Result<Addon> {
    Addon::query()
        .filter(Addon::id.eq(id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn update(
    _auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<AddonForm>,
) -> laravel::Result<Redirect> {
    let mut addon = find_addon(id).await?;
    let (Some(category), Some(kind)) = (parse_category(&form.category), parse_kind(&form.kind)) else {
        return back_with_flash("error", "Kategori atau jenis add-on tidak valid.");
    };

    update!(addon {
        name: form.name.trim().to_owned(),
        description: clean(form.description.clone()),
        category,
        kind,
        quota_key: clean(form.quota_key.clone()),
        quota_amount: form.quota_amount.unwrap_or(0).max(0),
        feature_key: clean(form.feature_key.clone()),
        compatible_package_slugs: if form.compatible_package_slugs.is_empty() {
            None
        } else {
            Some(Json(form.compatible_package_slugs.clone()))
        },
        price_monthly: form.price_monthly,
        price_yearly: form.price_yearly,
        price_one_time: form.price_one_time,
        is_active: form.is_active,
        is_sellable: form.is_sellable,
        sort_order: form.sort_order.unwrap_or(addon.sort_order),
    })
    .await?;

    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash("success", "Add-on tersimpan.")
}

pub async fn destroy(_auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let mut addon = find_addon(id).await?;
    update!(addon { is_active: false, is_sellable: false }).await?;
    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash("success", "Add-on dinonaktifkan.")
}
