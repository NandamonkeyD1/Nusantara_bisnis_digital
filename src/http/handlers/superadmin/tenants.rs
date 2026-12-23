use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::model::update;
use laravel::prelude::*;
use serde::Serialize;

use crate::http::handlers::app::present;
use crate::models::{Invoice, InvoiceItem, Package, Subscription, Tenant, TenantStatus, User};
use crate::services::{entitlements, notifications, provisioning};

fn back_with_flash(key: &str, message: &str) -> laravel::Result<Redirect> {
    laravel::inertia::flash(key, message)?;
    Ok(Redirect::back())
}

#[derive(Serialize)]
struct TenantRow {
    id: u64,
    company_name: String,
    slug: String,
    site_path: String,
    owner_name: String,
    owner_email: String,
    status: String,
    status_label: String,
    package_name: Option<String>,
    subscription_state: String,
    subscription_label: String,
    ends_at: Option<String>,
    is_published: bool,
    created_at: Option<String>,
}

#[laravel::query]
pub struct IndexQuery {
    pub search: Option<String>,
    pub status: Option<String>,
}

pub async fn index(Query(query): Query<IndexQuery>) -> laravel::Result<Response> {
    let mut builder = Tenant::query();
    if let Some(search) = query.search.as_deref().filter(|term| !term.is_empty()) {
        builder = builder.filter(Tenant::company_name.contains(search) | Tenant::slug.contains(search));
    }
    if let Some(status) = query.status.as_deref().filter(|term| !term.is_empty()) {
        let status = match status {
            "active" => Some(TenantStatus::Active),
            "suspended" => Some(TenantStatus::Suspended),
            "terminated" => Some(TenantStatus::Terminated),
            _ => None,
        };
        if let Some(status) = status {
            builder = builder.filter(Tenant::status.eq(status));
        }
    }

    let page = builder.order_by(Tenant::created_at.desc()).paginate(20).await?;

    // Precompute per-tenant data, then map synchronously into rows.
    let mut owners: std::collections::HashMap<u64, (String, String)> = std::collections::HashMap::new();
    let mut summaries: std::collections::HashMap<u64, (Option<String>, String, String, Option<String>, bool)> =
        std::collections::HashMap::new();
    for tenant in page.items() {
        if let Some(owner) = User::query().filter(User::id.eq(tenant.owner_user_id)).first().await? {
            owners.insert(tenant.id, (owner.name, owner.email));
        }
        let entitlement = entitlements::entitlement(tenant).await?;
        let website = provisioning::website_for_tenant(tenant.id).await?;
        summaries.insert(
            tenant.id,
            (
                entitlement.package.as_ref().map(|package| package.name.clone()),
                entitlement.state.value().to_owned(),
                entitlement.state.label().to_owned(),
                entitlement
                    .subscription
                    .as_ref()
                    .map(|subscription| present::date(&subscription.ends_at)),
                website.map(|website| website.is_published).unwrap_or(false),
            ),
        );
    }

    let tenants = page.map(|tenant| {
        let (owner_name, owner_email) = owners
            .get(&tenant.id)
            .cloned()
            .unwrap_or_default();
        let (package_name, subscription_state, subscription_label, ends_at, is_published) = summaries
            .get(&tenant.id)
            .cloned()
            .unwrap_or_default();
        TenantRow {
            id: tenant.id,
            company_name: tenant.company_name.clone(),
            slug: tenant.slug.clone(),
            site_path: tenant.site_path(),
            owner_name,
            owner_email,
            status: tenant.status.value().to_owned(),
            status_label: tenant.status.label().to_owned(),
            package_name,
            subscription_state,
            subscription_label,
            ends_at,
            is_published,
            created_at: Some(present::ts(&tenant.created_at)),
        }
    });

    Ok(inertia::render(
        "SuperAdmin/Tenants",
        props! {
            tenants => tenants,
            filters => serde_json::json!({
                "search": query.search.unwrap_or_default(),
                "status": query.status.unwrap_or_default(),
            }),
        },
    )
    .into_response())
}

async fn find_tenant(id: u64) -> laravel::Result<Tenant> {
    Tenant::query()
        .filter(Tenant::id.eq(id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn show(Params(id): Params<u64>) -> laravel::Result<Response> {
    let tenant = find_tenant(id).await?;
    let owner = User::query()
        .filter(User::id.eq(tenant.owner_user_id))
        .first()
        .await?;
    let website = provisioning::website_for_tenant(tenant.id).await?;
    let template = match &website {
        Some(website) => crate::models::WebsiteTemplate::query()
            .filter(crate::models::WebsiteTemplate::id.eq(website.template_id))
            .first()
            .await?,
        None => None,
    };
    let entitlement = entitlements::entitlement(&tenant).await?;

    let subscriptions = Subscription::query()
        .filter(Subscription::tenant_id.eq(tenant.id))
        .order_by(Subscription::created_at.desc())
        .get()
        .await?;
    let mut subscription_rows = Vec::new();
    for subscription in &subscriptions {
        let package_name = Package::query()
            .filter(Package::id.eq(subscription.package_id))
            .first()
            .await?
            .map(|package| package.name)
            .unwrap_or_else(|| "-".to_owned());
        subscription_rows.push(present::subscription_props(subscription, &package_name));
    }

    let invoices = Invoice::query()
        .filter(Invoice::tenant_id.eq(tenant.id))
        .order_by(Invoice::created_at.desc())
        .get()
        .await?;
    let mut invoice_rows = Vec::new();
    for invoice in &invoices {
        let items = InvoiceItem::query()
            .filter(InvoiceItem::invoice_id.eq(invoice.id))
            .get()
            .await?;
        invoice_rows.push(present::invoice_props(invoice, &items, Some(tenant.company_name.clone())));
    }

    let mut tenant_addon_rows = Vec::new();
    for (tenant_addon, addon) in &entitlement.active_addons {
        tenant_addon_rows.push(present::tenant_addon_props(tenant_addon, addon));
    }

    Ok(inertia::render(
        "SuperAdmin/TenantDetail",
        props! {
            tenant => present::tenant_props(&tenant),
            owner => owner.as_ref().map(|user| serde_json::json!({
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "phone": user.phone,
            })),
            website => match (&website, &template) {
                (Some(website), Some(template)) => Some(present::website_props(website, template)),
                _ => None,
            },
            entitlement => present::entitlement_props(&entitlement),
            subscriptions => subscription_rows,
            invoices => invoice_rows,
            tenant_addons => tenant_addon_rows,
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct StatusForm {
    #[validate(required, max_length(20))]
    status: String,
}

pub async fn update_status(
    _auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<StatusForm>,
) -> laravel::Result<Redirect> {
    let mut tenant = find_tenant(id).await?;

    let status = match form.status.as_str() {
        "active" => TenantStatus::Active,
        "suspended" => TenantStatus::Suspended,
        "terminated" => TenantStatus::Terminated,
        _ => return back_with_flash("error", "Status tidak valid."),
    };

    update!(tenant { status }).await?;

    let (title, body) = match status {
        TenantStatus::Active => ("Akun diaktifkan", "Akun Nusantara Bisnis Digital Anda telah diaktifkan kembali."),
        TenantStatus::Suspended => ("Akun ditangguhkan", "Akun Nusantara Bisnis Digital Anda ditangguhkan. Hubungi tim kami untuk informasi lebih lanjut."),
        TenantStatus::Terminated => ("Akun diakhiri", "Akun Nusantara Bisnis Digital Anda telah diakhiri."),
    };
    notifications::notify_tenant(&tenant, "account_status", title, body, None).await?;

    back_with_flash("success", "Status tenant diperbarui.")
}

pub async fn verify_domain(_auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let mut tenant = find_tenant(id).await?;
    if tenant.custom_domain.is_none() {
        return back_with_flash("error", "Tenant belum mengatur custom domain.");
    }
    update!(tenant { domain_verified_at: Some(laravel::now().timestamp()) }).await?;
    notifications::notify_tenant(
        &tenant,
        "domain_verified",
        "Domain terverifikasi",
        "Custom domain Anda sudah terverifikasi dan menjadi alamat utama website.",
        Some("/app/domain"),
    )
    .await?;
    back_with_flash("success", "Domain tenant ditandai terverifikasi.")
}
