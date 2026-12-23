pub mod appearance;
pub mod billing;
pub mod content;
pub mod dashboard;
pub mod domain;
pub mod messages;
pub mod notifications;
pub mod pages;
pub mod present;
pub mod preview;
pub mod profile;
pub mod seminar;
pub mod seo;
pub mod services_pro;

use laravel::inertia;
use laravel::prelude::*;

use crate::models::{Tenant, User, Website, WebsiteTemplate};
use crate::services::{entitlements, provisioning, settings};

/// The tenant owned by the signed-in Admin. Tenant isolation lives here:
/// every /app handler resolves content through this tenant only.
pub async fn own_tenant(user: &User) -> laravel::Result<Tenant> {
    Tenant::query()
        .filter(Tenant::owner_user_id.eq(user.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn own_website(tenant: &Tenant) -> laravel::Result<Website> {
    provisioning::website_for_tenant(tenant.id)
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn own_template(website: &Website) -> laravel::Result<WebsiteTemplate> {
    WebsiteTemplate::query()
        .filter(WebsiteTemplate::id.eq(website.template_id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn own_entitlement(tenant: &Tenant) -> laravel::Result<entitlements::Entitlement> {
    entitlements::entitlement(tenant).await
}

pub fn back_with_flash(key: &str, message: &str) -> laravel::Result<Redirect> {
    inertia::flash(key, message)?;
    Ok(Redirect::back())
}

pub fn back_with_error(message: &str) -> laravel::Result<Redirect> {
    back_with_flash("error", message)
}

/// Guard for content mutations: editing requires an editable access state.
/// The UI hides edit affordances when locked; this is the backend lock.
pub async fn guard_editable(tenant: &Tenant) -> laravel::Result<entitlements::Entitlement> {
    match entitlements::guard_edit(tenant).await? {
        Ok(entitlement) => Ok(entitlement),
        Err(_) => Err(laravel::abort(403)),
    }
}

/// Penegakan verifikasi email bertahap (keputusan C1): workspace tetap
/// bisa dijelajahi dan konten disiapkan, tetapi aksi yang membuat
/// website publik atau uang bergerak — publish dan checkout — menunggu
/// email terverifikasi. Aksi terblokir diarahkan ke halaman verifikasi
/// dengan pesan jelas, bukan error senyap. Super Admin dapat
/// melonggarkan penegakan ini dari Pengaturan Platform.
pub async fn guard_email_verified(user: &User) -> laravel::Result<Result<(), Redirect>> {
    if user.email_verified_at.is_some() || !settings::require_email_verification().await? {
        return Ok(Ok(()));
    }
    inertia::flash(
        "error",
        "Verifikasi email Anda terlebih dahulu untuk mempublikasikan website atau melakukan checkout. Link verifikasi sudah kami kirim ke email Anda.",
    )?;
    Ok(Err(Redirect::to("/verify-email")))
}

/// Quota guard for creates: flashes the Indonesian quota message instead
/// of erroring, so the tenant sees exactly what to upgrade.
pub async fn guard_quota(tenant: &Tenant, key: &str) -> laravel::Result<Result<entitlements::Entitlement, Redirect>> {
    match entitlements::guard_create(tenant, key).await? {
        Ok(entitlement) => Ok(Ok(entitlement)),
        Err(message) => Ok(Err(back_with_error(&message)?)),
    }
}
