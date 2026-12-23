use laravel::inertia::{self, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{
    Invoice, InvoiceItem, InvoiceItemKind, InvoiceStatus, Package, Subscription,
    SubscriptionStatus, Tenant,
};
use crate::services::entitlements;

#[derive(Serialize)]
struct MonthRow {
    month: String,
    revenue: u64,
    revenue_label: String,
    invoices_verified: u64,
}

#[derive(Serialize)]
struct PackageRow {
    name: String,
    active_subscriptions: u64,
    revenue: u64,
    revenue_label: String,
}

#[derive(Serialize)]
struct StatusRow {
    status: String,
    label: String,
    count: u64,
}

pub async fn show() -> laravel::Result<Response> {
    let now = laravel::now().timestamp();

    let invoices = Invoice::query().get().await?;
    let items = InvoiceItem::query().get().await?;
    let subscriptions = Subscription::query().get().await?;
    let tenants = Tenant::query().get().await?;

    // Revenue per month for the last 6 months (verified invoices).
    let mut months: Vec<MonthRow> = Vec::new();
    for back in (0..6).rev() {
        let start = now.clone().minus((back * 30).days());
        let month = start.format("%Y-%m").to_string();
        let mut revenue = 0u64;
        let mut count = 0u64;
        for invoice in &invoices {
            if invoice.status == InvoiceStatus::Verified {
                if let Some(verified_at) = &invoice.verified_at {
                    if verified_at.format("%Y-%m").to_string() == month {
                        revenue += invoice.total;
                        count += 1;
                    }
                }
            }
        }
        months.push(MonthRow {
            month,
            revenue,
            revenue_label: entitlements::format_rupiah(revenue),
            invoices_verified: count,
        });
    }

    let packages = Package::query().order_by(Package::sort_order).get().await?;
    let package_rows: Vec<PackageRow> = packages
        .iter()
        .map(|package| {
            let active = subscriptions
                .iter()
                .filter(|subscription| {
                    subscription.package_id == package.id
                        && subscription.effective_status(now.clone()) == SubscriptionStatus::Active
                })
                .count() as u64;
            let revenue: u64 = items
                .iter()
                .filter(|item| item.kind == InvoiceItemKind::Package && item.ref_id == package.id)
                .filter(|item| {
                    invoices
                        .iter()
                        .any(|invoice| invoice.id == item.invoice_id && invoice.status == InvoiceStatus::Verified)
                })
                .map(|item| item.amount)
                .sum();
            PackageRow {
                name: package.name.clone(),
                active_subscriptions: active,
                revenue,
                revenue_label: entitlements::format_rupiah(revenue),
            }
        })
        .collect();

    let invoice_statuses: Vec<StatusRow> = [
        InvoiceStatus::PendingPayment,
        InvoiceStatus::WaitingVerification,
        InvoiceStatus::Verified,
        InvoiceStatus::Rejected,
        InvoiceStatus::Expired,
        InvoiceStatus::Refunded,
    ]
    .into_iter()
    .map(|status| StatusRow {
        status: status.value().to_owned(),
        label: status.label().to_owned(),
        count: invoices
            .iter()
            .filter(|invoice| invoice.effective_status(now.clone()) == status)
            .count() as u64,
    })
    .collect();

    let subscription_statuses: Vec<StatusRow> = [
        SubscriptionStatus::Trial,
        SubscriptionStatus::PendingPayment,
        SubscriptionStatus::WaitingVerification,
        SubscriptionStatus::Active,
        SubscriptionStatus::Expired,
        SubscriptionStatus::Suspended,
        SubscriptionStatus::Cancelled,
    ]
    .into_iter()
    .map(|status| StatusRow {
        status: status.value().to_owned(),
        label: status.label().to_owned(),
        count: subscriptions
            .iter()
            .filter(|subscription| subscription.effective_status(now.clone()) == status)
            .count() as u64,
    })
    .collect();

    let revenue_total: u64 = invoices
        .iter()
        .filter(|invoice| invoice.status == InvoiceStatus::Verified)
        .map(|invoice| invoice.total)
        .sum();
    let mrr: u64 = subscriptions
        .iter()
        .filter(|subscription| subscription.effective_status(now.clone()) == SubscriptionStatus::Active)
        .map(|subscription| {
            if subscription.period_months > 0 {
                subscription.price_snapshot / subscription.period_months as u64
            } else {
                0
            }
        })
        .sum();

    Ok(inertia::render(
        "SuperAdmin/Reports",
        props! {
            months => months,
            packages => package_rows,
            invoice_statuses => invoice_statuses,
            subscription_statuses => subscription_statuses,
            tenants_total => tenants.len() as u64,
            revenue_total => revenue_total,
            revenue_total_label => entitlements::format_rupiah(revenue_total),
            mrr => mrr,
            mrr_label => entitlements::format_rupiah(mrr),
        },
    )
    .into_response())
}
