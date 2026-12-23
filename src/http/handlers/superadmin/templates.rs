use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;

use crate::models::{TemplateTier, User, WebsiteTemplate};
use crate::services::entitlements::{AccessState, Entitlement, Quotas, Usage};
use crate::services::slug;

use crate::http::handlers::app::present;

fn back_with_flash(key: &str, message: &str) -> laravel::Result<Redirect> {
    laravel::inertia::flash(key, message)?;
    Ok(Redirect::back())
}

pub async fn index() -> laravel::Result<Response> {
    let templates = WebsiteTemplate::query()
        .order_by(WebsiteTemplate::sort_order)
        .get()
        .await?;

    let showcase = Entitlement {
        state: AccessState::Active { ends_at: laravel::now().timestamp() },
        subscription: None,
        package: None,
        quotas: Quotas::default(),
        usage: Usage::default(),
        features: Vec::new(),
        template_tier: TemplateTier::Premium,
        active_addons: Vec::new(),
    };

    Ok(inertia::render(
        "SuperAdmin/Templates",
        props! {
            templates => templates.iter().map(|template| present::template_props(template, &showcase)).collect::<Vec<_>>(),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct TemplateForm {
    #[validate(required, max_length(120))]
    name: String,
    #[validate(max_length(500))]
    description: Option<String>,
    #[validate(required, max_length(20))]
    tier: String,
    #[validate(required, max_length(9))]
    default_primary_color: String,
    #[validate(required, max_length(9))]
    default_secondary_color: String,
    #[serde(default)]
    is_active: bool,
    sort_order: Option<i32>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn parse_tier(value: &str) -> Option<TemplateTier> {
    Some(match value {
        "standard" => TemplateTier::Standard,
        "business" => TemplateTier::Business,
        "premium" => TemplateTier::Premium,
        _ => return None,
    })
}

fn valid_color(value: &str) -> bool {
    value.len() == 7 && value.starts_with('#') && value[1..].chars().all(|c| c.is_ascii_hexdigit())
}

pub async fn store(_auth: Authenticated<User>, Valid(form): Valid<TemplateForm>) -> laravel::Result<Redirect> {
    let Some(tier) = parse_tier(&form.tier) else {
        return back_with_flash("error", "Tier template tidak valid.");
    };
    if !valid_color(&form.default_primary_color) || !valid_color(&form.default_secondary_color) {
        return back_with_flash("error", "Format warna harus #RRGGBB.");
    }

    let template_slug = slug::slugify(&form.name);
    if WebsiteTemplate::query()
        .filter(WebsiteTemplate::slug.eq(template_slug.clone()))
        .exists()
        .await?
    {
        return back_with_flash("error", "Template dengan nama serupa sudah ada.");
    }

    create!(WebsiteTemplate {
        slug: template_slug,
        name: form.name.trim().to_owned(),
        description: clean(form.description.clone()),
        tier,
        default_primary_color: form.default_primary_color.clone(),
        default_secondary_color: form.default_secondary_color.clone(),
        is_active: form.is_active,
        sort_order: form.sort_order.unwrap_or(0),
    })
    .await?;

    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash("success", "Template ditambahkan.")
}

async fn find_template(id: u64) -> laravel::Result<WebsiteTemplate> {
    WebsiteTemplate::query()
        .filter(WebsiteTemplate::id.eq(id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn update(
    _auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<TemplateForm>,
) -> laravel::Result<Redirect> {
    let mut template = find_template(id).await?;
    let Some(tier) = parse_tier(&form.tier) else {
        return back_with_flash("error", "Tier template tidak valid.");
    };
    if !valid_color(&form.default_primary_color) || !valid_color(&form.default_secondary_color) {
        return back_with_flash("error", "Format warna harus #RRGGBB.");
    }

    update!(template {
        name: form.name.trim().to_owned(),
        description: clean(form.description.clone()),
        tier,
        default_primary_color: form.default_primary_color.clone(),
        default_secondary_color: form.default_secondary_color.clone(),
        is_active: form.is_active,
        sort_order: form.sort_order.unwrap_or(template.sort_order),
    })
    .await?;

    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash("success", "Template tersimpan.")
}

pub async fn destroy(_auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let mut template = find_template(id).await?;
    update!(template { is_active: false }).await?;
    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash("success", "Template dinonaktifkan.")
}
