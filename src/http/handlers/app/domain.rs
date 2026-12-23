use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::model::update;
use laravel::prelude::*;

use crate::models::{Tenant, User};
use crate::services::slug;

use super::present;

pub async fn show(auth: Authenticated<User>, request: Request) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    Ok(inertia::render(
        "App/Domain",
        props! {
            tenant => present::tenant_props(&tenant),
            entitlement => present::entitlement_props(&entitlement),
            platform_host => request.host().to_owned(),
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct SlugForm {
    #[validate(required, max_length(120))]
    slug: String,
}

pub async fn update_slug(auth: Authenticated<User>, Valid(form): Valid<SlugForm>) -> laravel::Result<Redirect> {
    let mut tenant = super::own_tenant(&auth).await?;
    super::guard_editable(&tenant).await?;

    let new_slug = slug::unique_tenant_slug(&form.slug, Some(tenant.id)).await?;
    update!(tenant { slug: new_slug }).await?;
    super::back_with_flash("success", "Alamat website (subdomain) diperbarui.")
}

#[laravel::input]
#[validate(authenticated)]
pub struct DomainForm {
    #[validate(max_length(190))]
    custom_domain: Option<String>,
}

fn valid_domain(domain: &str) -> bool {
    let domain = domain.trim().to_lowercase();
    if domain.is_empty() || domain.len() > 190 || domain.contains("://") || domain.contains('/') {
        return false;
    }
    let parts: Vec<&str> = domain.split('.').collect();
    parts.len() >= 2
        && parts.iter().all(|part| {
            !part.is_empty()
                && part.len() <= 63
                && part
                    .chars()
                    .all(|c| c.is_ascii_alphanumeric() || c == '-')
                && !part.starts_with('-')
                && !part.ends_with('-')
        })
        && parts.last().is_some_and(|tld| tld.len() >= 2 && tld.chars().all(|c| c.is_ascii_alphabetic()))
}

pub async fn update_domain(auth: Authenticated<User>, Valid(form): Valid<DomainForm>) -> laravel::Result<Redirect> {
    let mut tenant = super::own_tenant(&auth).await?;
    let entitlement = super::guard_editable(&tenant).await?;

    let domain = form
        .custom_domain
        .map(|value| value.trim().to_lowercase())
        .filter(|value| !value.is_empty());

    if let Some(domain) = &domain {
        if !entitlement.has_feature("custom_domain") {
            return super::back_with_error(
                "Custom domain membutuhkan paket Business/Professional atau add-on Custom Domain.",
            );
        }
        if !valid_domain(domain) {
            return super::back_with_error("Format domain tidak valid. Contoh: perusahaananda.com");
        }
        let taken = Tenant::query()
            .filter(Tenant::custom_domain.eq(domain.clone()))
            .first()
            .await?;
        if let Some(other) = taken {
            if other.id != tenant.id {
                return super::back_with_error("Domain tersebut sudah digunakan tenant lain.");
            }
        }
    }

    let domain_changed = tenant.custom_domain != domain;
    update!(tenant {
        custom_domain: domain,
        domain_verified_at: if domain_changed { None } else { tenant.domain_verified_at.clone() },
    })
    .await?;

    super::back_with_flash(
        "success",
        "Domain tersimpan. Arahkan DNS domain ke server platform lalu hubungi tim kami untuk verifikasi.",
    )
}
