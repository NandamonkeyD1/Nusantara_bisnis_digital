use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::User;

use super::present;

pub async fn show(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let website = super::own_website(&tenant).await?;
    let template = super::own_template(&website).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    Ok(inertia::render(
        "App/Preview",
        props! {
            tenant => present::tenant_props(&tenant),
            website => present::website_props(&website, &template),
            entitlement => present::entitlement_props(&entitlement),
            preview_url => format!("{}?preview=1", tenant.site_path()),
            live_url => tenant.site_path(),
        },
    )
    .into_response())
}
