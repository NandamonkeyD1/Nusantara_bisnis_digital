use laravel::inertia::{self, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{
    Invoice, InvoiceStatus, Package, Subscription, SubscriptionStatus, Tenant, TenantAddon,
    TenantStatus, Website,
};
use crate::services::entitlements;

use crate::http::handlers::app::present;

#[derive(Serialize)]
struct Stats {
    tenants_total: u64,
    tenants_active: u64,
    websites_published: u64,
    trials: u64,
    subscriptions_active: u64,
    subscriptions_expired: u64,
    invoices_waiting: u64,
    invoices_pending: u64,
    revenue_total: u64,
    revenue_total_label: String,
    revenue_month: u64,
    revenue_month_label: String,
    mrr: u64,
    mrr_label: String,
}

#[derive(Serialize)]
struct PopularRow {
    name: String,
    count: u64,
}

#[derive(Serialize)]
struct RecentInvoice {
    id: u64,
    number: String,
    company_name: String,
    status: String,
    status_label: String,
    total_label: String,
    created_at: Option<String>,
}

#[derive(Serialize)]
struct RecentTenant {
    id: u64,
    company_name: String,
    slug: String,
    status: String,
    created_at: Option<String>,
}

pub async fn show() -> laravel::Result<Response> {
    let now = laravel::now().timestamp();

    let tenants = Tenant::query().get().await?;
    let tenants_total = tenants.len() as u64;
    let tenants_active = tenants
        .iter()
        .filter(|tenant| tenant.status == TenantStatus::Active)
        .count() as u64;

    let websites_published = Website::query()
        .filter(Website::is_published.eq(true))
        .count()
        .await?;

    let subscriptions = Subscription::query().get().await?;
    let mut trials = 0u64;
    let mut subscriptions_active = 0u64;
    let mut subscriptions_expired = 0u64;
    let mut mrr = 0u64;
    for subscription in &subscriptions {
        match subscription.effective_status(now.clone()) {
            SubscriptionStatus::Trial => trials += 1,
            SubscriptionStatus::Active => {
                subscriptions_active += 1;
                if subscription.period_months > 0 {
                    mrr += subscription.price_snapshot / subscription.period_months as u64;
                }
            }
            SubscriptionStatus::Expired => subscriptions_expired += 1,
            _ => {}
        }
    }

    let invoices = Invoice::query().get().await?;
    let mut invoices_waiting = 0u64;
    let mut invoices_pending = 0u64;
    let mut revenue_total = 0u64;
    let mut revenue_month = 0u64;
    let month_start = now.clone().minus(30.days());
    for invoice in &invoices {
        match invoice.effective_status(now.clone()) {
            InvoiceStatus::WaitingVerification => invoices_waiting += 1,
            InvoiceStatus::PendingPayment => invoices_pending += 1,
            _ => {}
        }
        if invoice.status == InvoiceStatus::Verified {
            revenue_total += invoice.total;
            if invoice
                .verified_at
                .as_ref()
                .is_some_and(|verified_at| verified_at >= &month_start)
            {
                revenue_month += invoice.total;
            }
        }
    }

    let packages = Package::query().order_by(Package::sort_order).get().await?;
    let popular_packages: Vec<PopularRow> = packages
        .iter()
        .map(|package| PopularRow {
            name: package.name.clone(),
            count: subscriptions
                .iter()
                .filter(|subscription| {
                    subscription.package_id == package.id
                        && subscription.effective_status(now.clone()) == SubscriptionStatus::Active
                })
                .count() as u64,
        })
        .collect();

    let tenant_addons = TenantAddon::query().get().await?;
    let addons = crate::models::Addon::query()
        .order_by(crate::models::Addon::sort_order)
        .get()
        .await?;
    let mut popular_addons: Vec<PopularRow> = addons
        .iter()
        .map(|addon| PopularRow {
            name: addon.name.clone(),
            count: tenant_addons
                .iter()
                .filter(|row| row.addon_id == addon.id && row.is_active_at(now.clone()))
                .count() as u64,
        })
        .filter(|row| row.count > 0)
        .collect();
    popular_addons.sort_by_key(|row| std::cmp::Reverse(row.count));
    popular_addons.truncate(5);

    let recent_invoices = Invoice::query()
        .order_by(Invoice::created_at.desc())
        .get()
        .await?;
    let mut recent_invoice_rows = Vec::new();
    for invoice in recent_invoices.iter().take(8) {
        let company_name = Tenant::query()
            .filter(Tenant::id.eq(invoice.tenant_id))
            .first()
            .await?
            .map(|tenant| tenant.company_name)
            .unwrap_or_else(|| "-".to_owned());
        let effective = invoice.effective_status(now.clone());
        recent_invoice_rows.push(RecentInvoice {
            id: invoice.id,
            number: invoice.number.clone(),
            company_name,
            status: effective.value().to_owned(),
            status_label: effective.label().to_owned(),
            total_label: entitlements::format_rupiah(invoice.total),
            created_at: Some(present::ts(&invoice.created_at)),
        });
    }

    let recent_tenants = Tenant::query()
        .order_by(Tenant::created_at.desc())
        .get()
        .await?;
    let recent_tenant_rows: Vec<RecentTenant> = recent_tenants
        .iter()
        .take(8)
        .map(|tenant| RecentTenant {
            id: tenant.id,
            company_name: tenant.company_name.clone(),
            slug: tenant.slug.clone(),
            status: tenant.status.value().to_owned(),
            created_at: Some(present::ts(&tenant.created_at)),
        })
        .collect();

    Ok(inertia::render(
        "SuperAdmin/Dashboard",
        props! {
            stats => Stats {
                tenants_total,
                tenants_active,
                websites_published,
                trials,
                subscriptions_active,
                subscriptions_expired,
                invoices_waiting,
                invoices_pending,
                revenue_total,
                revenue_total_label: entitlements::format_rupiah(revenue_total),
                revenue_month,
                revenue_month_label: entitlements::format_rupiah(revenue_month),
                mrr,
                mrr_label: entitlements::format_rupiah(mrr),
            },
            popular_packages => popular_packages,
            popular_addons => popular_addons,
            recent_invoices => recent_invoice_rows,
            recent_tenants => recent_tenant_rows,
        },
    )
    .into_response())
}
