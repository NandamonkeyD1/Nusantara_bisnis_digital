use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::User;
use crate::services::settings;

fn back_with_flash(key: &str, message: &str) -> laravel::Result<Redirect> {
    laravel::inertia::flash(key, message)?;
    Ok(Redirect::back())
}

pub async fn show() -> laravel::Result<Response> {
    Ok(inertia::render(
        "SuperAdmin/Settings",
        props! {
            settings => serde_json::json!({
                "platform_name": settings::get("platform_name").await?.unwrap_or_else(|| "Nusantara Bisnis Digital".to_owned()),
                "trial_days": settings::trial_days().await?,
                "grace_days": settings::grace_days().await?,
                "invoice_due_days": settings::invoice_due_days().await?,
                "retention_days": settings::get_i64("retention_days", 90).await?,
                "wa_center_number": settings::wa_center_number().await?,
                "require_email_verification": settings::require_email_verification().await?,
                "email_delivery_configured": settings::email_delivery_configured(),
            }),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct SettingsForm {
    #[validate(max_length(120))]
    platform_name: Option<String>,
    trial_days: i64,
    grace_days: i64,
    invoice_due_days: i64,
    retention_days: i64,
    #[validate(max_length(30))]
    wa_center_number: Option<String>,
    #[serde(default)]
    require_email_verification: bool,
}

pub async fn update(_auth: Authenticated<User>, Valid(form): Valid<SettingsForm>) -> laravel::Result<Redirect> {
    if !(0..=365).contains(&form.trial_days)
        || !(0..=365).contains(&form.grace_days)
        || !(1..=90).contains(&form.invoice_due_days)
        || !(0..=3650).contains(&form.retention_days)
    {
        return back_with_flash("error", "Nilai pengaturan di luar rentang yang wajar.");
    }

    if let Some(name) = form
        .platform_name
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
    {
        settings::set("platform_name", &name).await?;
    }
    settings::set("trial_days", &form.trial_days.to_string()).await?;
    settings::set("grace_days", &form.grace_days.to_string()).await?;
    settings::set("invoice_due_days", &form.invoice_due_days.to_string()).await?;
    settings::set("retention_days", &form.retention_days.to_string()).await?;
    settings::set(
        "wa_center_number",
        form.wa_center_number.as_deref().unwrap_or("").trim(),
    )
    .await?;
    settings::set(
        "require_email_verification",
        if form.require_email_verification { "1" } else { "0" },
    )
    .await?;

    crate::http::handlers::public::landing::invalidate_landing_cache();
    back_with_flash("success", "Pengaturan platform tersimpan.")
}
