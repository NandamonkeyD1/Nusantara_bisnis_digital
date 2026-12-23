use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, props};
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{User, WebsiteTemplate};
use crate::services::{entitlements, renderer, umkm};

use super::present;

pub async fn show(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let website = super::own_website(&tenant).await?;
    let template = super::own_template(&website).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    let templates = WebsiteTemplate::query()
        .filter(WebsiteTemplate::is_active.eq(true))
        .order_by(WebsiteTemplate::sort_order)
        .get()
        .await?;

    Ok(inertia::render(
        "App/Appearance",
        props! {
            tenant => present::tenant_props(&tenant),
            website => present::website_props(&website, &template),
            templates => templates.iter().map(|template| present::template_props(template, &entitlement)).collect::<Vec<_>>(),
            entitlement => present::entitlement_props(&entitlement),
            fonts => renderer::FONT_CHOICES,
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateForm {
    template_id: u64,
    #[validate(max_length(9))]
    primary_color: Option<String>,
    #[validate(max_length(9))]
    secondary_color: Option<String>,
    #[validate(max_length(80))]
    font_family: Option<String>,
    #[validate(max_length(10))]
    default_theme_mode: Option<String>,
    #[validate(max_length(190))]
    hero_title: Option<String>,
    #[validate(max_length(500))]
    hero_subtitle: Option<String>,
    #[validate(max_length(80))]
    hero_cta_label: Option<String>,
    #[validate(max_length(500))]
    hero_cta_url: Option<String>,
    #[validate(max_length(255))]
    banner_text: Option<String>,
    #[validate(
        image.message("Berkas harus berupa gambar JPG, PNG, atau WebP yang valid."),
        max_kilobytes(5120).message("Ukuran gambar maksimal 5 MB."),
        label = "gambar"
    )]
    hero_image: Option<UploadedFile>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn valid_color(value: &Option<String>) -> bool {
    match value {
        None => true,
        Some(color) => color.len() == 7 && color.starts_with('#') && color[1..].chars().all(|c| c.is_ascii_hexdigit()),
    }
}

pub async fn update(auth: Authenticated<User>, Valid(form): Valid<UpdateForm>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut website = super::own_website(&tenant).await?;
    let entitlement = super::guard_editable(&tenant).await?;

    let template = WebsiteTemplate::query()
        .filter(WebsiteTemplate::id.eq(form.template_id) & WebsiteTemplate::is_active.eq(true))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;
    if template.tier > entitlement.template_tier {
        return super::back_with_error("Template tersebut membutuhkan paket atau add-on Premium Template.");
    }

    let primary_color = clean(form.primary_color);
    let secondary_color = clean(form.secondary_color);
    if !valid_color(&primary_color) || !valid_color(&secondary_color) {
        return super::back_with_error("Format warna harus #RRGGBB.");
    }
    if (primary_color.is_some() || secondary_color.is_some()) && !entitlement.has_feature("custom_color") {
        return super::back_with_error(
            "Warna kustom membutuhkan paket Business/Professional atau add-on Custom Color.",
        );
    }

    let font_family = clean(form.font_family);
    if let Some(font) = &font_family {
        if !renderer::FONT_CHOICES.contains(&font.as_str()) {
            return super::back_with_error("Font tidak tersedia.");
        }
        if !entitlement.has_feature("custom_font") {
            return super::back_with_error(
                "Font kustom membutuhkan paket Business/Professional atau add-on Custom Font.",
            );
        }
    }

    let hero_cta_label = clean(form.hero_cta_label);
    let hero_cta_url = clean(form.hero_cta_url);
    let banner_text = clean(form.banner_text);
    if (hero_cta_label.is_some() || hero_cta_url.is_some() || form.hero_image.is_some())
        && !entitlement.has_feature("premium_hero")
    {
        return super::back_with_error(
            "Hero lanjutan (gambar + tombol CTA) membutuhkan paket Business/Professional atau add-on Premium Hero.",
        );
    }
    if banner_text.is_some() && !entitlement.has_feature("custom_banner") {
        return super::back_with_error(
            "Banner pengumuman membutuhkan paket Business/Professional atau add-on Custom Banner.",
        );
    }

    let hero_image_path = match form.hero_image {
        Some(file) => Some(umkm::store_upload(file, &format!("tenants/{}", tenant.id)).await?),
        None => website.hero_image_path.clone(),
    };

    // Mode bawaan situs: bebas untuk semua paket (bukan fitur
    // berbayar) — pengunjung tetap bisa mengganti lewat toggle.
    let default_theme_mode = match clean(form.default_theme_mode).as_deref() {
        Some("light") => "light".to_owned(),
        Some("dark") => "dark".to_owned(),
        Some("auto") => "auto".to_owned(),
        Some(_) => return super::back_with_error("Mode tampilan tidak dikenal."),
        None => website.resolved_theme_mode().to_owned(),
    };

    let font_family = font_family.unwrap_or_else(|| website.font_family.clone());
    update!(website {
        template_id: template.id,
        primary_color,
        secondary_color,
        font_family,
        default_theme_mode,
        hero_title: clean(form.hero_title),
        hero_subtitle: clean(form.hero_subtitle),
        hero_image_path,
        hero_cta_label,
        hero_cta_url,
        banner_text,
    })
    .await?;

    super::back_with_flash("success", "Tampilan website tersimpan.")
}

pub async fn toggle_publish(auth: Authenticated<User>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut website = super::own_website(&tenant).await?;

    if website.is_published {
        update!(website { is_published: false }).await?;
        return super::back_with_flash("success", "Website diturunkan dari publik (draft).");
    }

    if let Err(redirect) = super::guard_email_verified(&auth).await? {
        return Ok(redirect);
    }

    let entitlement = super::own_entitlement(&tenant).await?;
    if !entitlement.state.website_online() {
        return super::back_with_error("Langganan tidak aktif. Perpanjang langganan untuk mempublikasikan website.");
    }
    update!(website {
        is_published: true,
        published_at: Some(laravel::now().timestamp()),
    })
    .await?;
    super::back_with_flash("success", "Website terpublikasi.")
}
