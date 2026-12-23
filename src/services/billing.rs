use laravel::model::{create, update};
use laravel::prelude::*;
use laravel::time::Timestamp;

use crate::models::{
    Addon, Invoice, InvoiceItem, InvoiceItemKind, InvoiceStatus, Package, ProfessionalService, ServiceOrder,
    ServiceOrderStatus, Subscription, SubscriptionSource, SubscriptionStatus, Tenant, TenantAddon, User,
};
use crate::services::entitlements;
use crate::services::notifications;
use crate::services::settings;

pub struct CartItem {
    pub kind: InvoiceItemKind,
    pub ref_id: u64,
    pub period_months: i32,
    pub qty: i32,
}

pub async fn next_invoice_number() -> laravel::Result<String> {
    let today = laravel::now().format("%Y%m%d");
    let prefix = format!("INV-{today}-");
    let count = Invoice::query()
        .filter(Invoice::number.starts_with(&prefix))
        .count()
        .await?;
    Ok(format!("{prefix}{:04}", count + 1))
}

/// Build an invoice from validated cart items. Prices are snapshotted from
/// the catalog at issue time; later price edits never rewrite history.
pub async fn create_invoice(tenant: &Tenant, cart: &[CartItem]) -> laravel::Result<Result<Invoice, String>> {
    if cart.is_empty() {
        return Ok(Err("Pilih minimal satu paket, add-on, atau layanan.".to_owned()));
    }

    let entitlement = entitlements::entitlement(tenant).await?;
    let current_package_slug = entitlement
        .package
        .as_ref()
        .map(|package| package.slug.clone())
        .unwrap_or_default();

    // Resolve the effective package after this purchase for compatibility.
    let mut target_package_slug = current_package_slug.clone();
    for item in cart {
        if item.kind == InvoiceItemKind::Package {
            if let Some(package) = Package::query().filter(Package::id.eq(item.ref_id)).first().await? {
                target_package_slug = package.slug.clone();
            }
        }
    }

    let mut lines: Vec<(InvoiceItemKind, u64, String, i32, u64, i32)> = Vec::new();
    for item in cart {
        let qty = item.qty.max(1);
        match item.kind {
            InvoiceItemKind::Package => {
                let Some(package) = Package::query()
                    .filter(Package::id.eq(item.ref_id) & Package::is_active.eq(true))
                    .first()
                    .await?
                else {
                    return Ok(Err("Paket tidak ditemukan atau tidak aktif.".to_owned()));
                };
                let Some(price) = package.price_for(item.period_months) else {
                    return Ok(Err("Periode paket tidak valid.".to_owned()));
                };
                lines.push((
                    item.kind,
                    package.id,
                    format!("Paket {} — {} bulan", package.name, item.period_months),
                    item.period_months,
                    price,
                    1,
                ));
            }
            InvoiceItemKind::Addon => {
                let Some(addon) = Addon::query()
                    .filter(Addon::id.eq(item.ref_id) & Addon::is_active.eq(true) & Addon::is_sellable.eq(true))
                    .first()
                    .await?
                else {
                    return Ok(Err("Add-on tidak ditemukan atau belum dijual.".to_owned()));
                };
                if !target_package_slug.is_empty() && !addon.is_compatible_with(&target_package_slug) {
                    return Ok(Err(format!(
                        "Add-on {} tidak kompatibel dengan paket Anda.",
                        addon.name
                    )));
                }
                let Some(price) = addon.price_for(item.period_months) else {
                    return Ok(Err(format!("Periode add-on {} tidak valid.", addon.name)));
                };
                let period_label = match item.period_months {
                    0 => "sekali bayar".to_owned(),
                    1 => "1 bulan".to_owned(),
                    12 => "12 bulan".to_owned(),
                    months => format!("{months} bulan"),
                };
                lines.push((
                    item.kind,
                    addon.id,
                    format!("Add-on {} — {}", addon.name, period_label),
                    item.period_months,
                    price,
                    qty,
                ));
            }
            InvoiceItemKind::Service => {
                let Some(service) = ProfessionalService::query()
                    .filter(ProfessionalService::id.eq(item.ref_id) & ProfessionalService::is_active.eq(true))
                    .first()
                    .await?
                else {
                    return Ok(Err("Layanan profesional tidak ditemukan.".to_owned()));
                };
                lines.push((
                    item.kind,
                    service.id,
                    format!("Layanan {}", service.name),
                    0,
                    service.price,
                    qty,
                ));
            }
        }
    }

    let total: u64 = lines.iter().map(|line| line.4 * line.5 as u64).sum();
    let due_at = laravel::now().plus(settings::invoice_due_days().await?.days());

    // A1: invoice paket dari tenant yang masih trial menjanjikan kredit
    // sisa hari trial; nilai finalnya dikunci saat verifikasi.
    let buys_package = cart.iter().any(|item| item.kind == InvoiceItemKind::Package);
    let trial_credit_days = if buys_package {
        trial_credit_days(tenant).await?
    } else {
        0
    };

    let invoice = create!(Invoice {
        tenant_id: tenant.id,
        number: next_invoice_number().await?,
        status: InvoiceStatus::PendingPayment,
        subtotal: total,
        total,
        due_at: Some(due_at),
        trial_credit_days: trial_credit_days as i32,
    })
    .await?;

    for (kind, ref_id, label, period_months, unit_price, qty) in lines {
        create!(InvoiceItem {
            invoice_id: invoice.id,
            kind,
            ref_id,
            label,
            period_months,
            unit_price,
            qty,
            amount: unit_price * qty as u64,
        })
        .await?;
    }

    notifications::notify_tenant(
        tenant,
        "invoice_created",
        "Invoice baru diterbitkan",
        &format!(
            "Invoice {} sebesar {} menunggu pembayaran.",
            invoice.number,
            entitlements::format_rupiah(invoice.total)
        ),
        Some(&format!("/app/langganan/invoice/{}", invoice.id)),
    )
    .await?;

    Ok(Ok(invoice))
}

pub async fn upload_proof(invoice: &mut Invoice, proof_path: String) -> laravel::Result<Result<(), String>> {
    let now = laravel::now().timestamp();
    match invoice.effective_status(now) {
        InvoiceStatus::PendingPayment | InvoiceStatus::Rejected => {}
        InvoiceStatus::Expired => {
            return Ok(Err(
                "Invoice sudah kedaluwarsa. Buat invoice baru untuk melanjutkan.".to_owned()
            ));
        }
        _ => return Ok(Err("Bukti pembayaran tidak dapat diubah pada status ini.".to_owned())),
    }

    update!(invoice {
        proof_path: Some(proof_path),
        proof_uploaded_at: Some(now),
        status: InvoiceStatus::WaitingVerification,
        rejection_reason: None,
    })
    .await?;

    let tenant = Tenant::query().filter(Tenant::id.eq(invoice.tenant_id)).first().await?;
    if let Some(tenant) = tenant {
        notifications::notify_super_admins(
            "payment_proof",
            "Bukti pembayaran masuk",
            &format!(
                "{} mengunggah bukti pembayaran invoice {} ({}).",
                tenant.company_name,
                invoice.number,
                entitlements::format_rupiah(invoice.total)
            ),
            Some(&format!("/superadmin/invoices/{}", invoice.id)),
        )
        .await?;
    }

    Ok(Ok(()))
}

/// Verify a payment: the only path that activates packages, add-ons, and
/// professional-service orders. Unverified invoices change nothing.
pub async fn verify_invoice(invoice: &mut Invoice, verifier: &User) -> laravel::Result<Result<(), String>> {
    if invoice.status != InvoiceStatus::WaitingVerification {
        return Ok(Err(
            "Hanya invoice menunggu verifikasi yang dapat diverifikasi.".to_owned()
        ));
    }

    let tenant = Tenant::query()
        .filter(Tenant::id.eq(invoice.tenant_id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    let items = InvoiceItem::query()
        .filter(InvoiceItem::invoice_id.eq(invoice.id))
        .get()
        .await?;

    let now = laravel::now().timestamp();
    let mut applied_trial_credit_days = 0;

    for item in &items {
        match item.kind {
            InvoiceItemKind::Package => {
                applied_trial_credit_days = activate_package(&tenant, item, now).await?;
            }
            InvoiceItemKind::Addon => {
                activate_addon(&tenant, item, now).await?;
            }
            InvoiceItemKind::Service => {
                for _ in 0..item.qty.max(1) {
                    create!(ServiceOrder {
                        tenant_id: tenant.id,
                        professional_service_id: item.ref_id,
                        invoice_id: Some(invoice.id),
                        status: ServiceOrderStatus::Active,
                    })
                    .await?;
                }
            }
        }
    }

    update!(invoice {
        status: InvoiceStatus::Verified,
        verified_by: Some(verifier.id),
        verified_at: Some(now),
        trial_credit_days: applied_trial_credit_days as i32,
    })
    .await?;

    notifications::notify_tenant(
        &tenant,
        "invoice_verified",
        "Pembayaran terverifikasi",
        &format!(
            "Invoice {} sudah terverifikasi. Paket/add-on Anda aktif sekarang.",
            invoice.number
        ),
        Some("/app/langganan"),
    )
    .await?;

    Ok(Ok(()))
}

/// Sisa hari trial tenant saat ini (0 bila tidak sedang trial atau trial
/// sudah habis). Dipakai untuk pratinjau kredit di checkout/invoice dan
/// untuk menerapkan kreditnya saat aktivasi.
pub async fn trial_credit_days(tenant: &Tenant) -> laravel::Result<i64> {
    let now = laravel::now().timestamp();
    let Some(current) = entitlements::current_subscription(tenant.id).await? else {
        return Ok(0);
    };
    if current.effective_status(now) == SubscriptionStatus::Trial && current.ends_at > now {
        Ok(now.diff_in_days(&current.ends_at).max(0))
    } else {
        Ok(0)
    }
}

/// Mengembalikan kredit hari trial yang diterapkan (0 untuk aktivasi
/// berbayar biasa) agar invoice dapat mencatat nilai finalnya.
async fn activate_package(tenant: &Tenant, item: &InvoiceItem, now: Timestamp) -> laravel::Result<i64> {
    let current = entitlements::current_subscription(tenant.id).await?;

    // A1: upgrade dari trial yang masih berjalan mengonversi sisa hari
    // trial menjadi kredit hari penuh di akhir periode berbayar.
    if let Some(current) = &current {
        if current.effective_status(now) == SubscriptionStatus::Trial && current.ends_at > now {
            let credit_days = now.diff_in_days(&current.ends_at).max(0);
            create!(Subscription {
                tenant_id: tenant.id,
                package_id: item.ref_id,
                status: SubscriptionStatus::Active,
                source: SubscriptionSource::Purchase,
                period_months: item.period_months,
                price_snapshot: item.unit_price,
                starts_at: now,
                ends_at: now.plus(item.period_months.months()).plus(credit_days.days()),
                trial_credit_days: credit_days as i32,
            })
            .await?;
            return Ok(credit_days);
        }
    }

    // Renewal of the same package extends from the current end date;
    // an upgrade takes effect immediately and converts the remaining
    // paid days into credit days on the new package (simple prorata);
    // a downgrade is scheduled to start when the current period ends.
    let (starts_at, ends_at) = match &current {
        Some(current) if current.effective_status(now) == SubscriptionStatus::Active && current.ends_at > now => {
            if current.package_id == item.ref_id {
                (now, current.ends_at.plus(item.period_months.months()))
            } else if is_upgrade(current, item).await? {
                let remaining_days = now.diff_in_days(&current.ends_at).max(0);
                let credit_days = prorata_credit_days(current, item, remaining_days).await?;
                (now, now.plus(item.period_months.months()).plus(credit_days.days()))
            } else {
                (current.ends_at, current.ends_at.plus(item.period_months.months()))
            }
        }
        _ => (now, now.plus(item.period_months.months())),
    };

    create!(Subscription {
        tenant_id: tenant.id,
        package_id: item.ref_id,
        status: SubscriptionStatus::Active,
        source: SubscriptionSource::Purchase,
        period_months: item.period_months,
        price_snapshot: item.unit_price,
        starts_at,
        ends_at,
    })
    .await?;

    Ok(0)
}

async fn is_upgrade(current: &Subscription, item: &InvoiceItem) -> laravel::Result<bool> {
    let current_package = Package::query()
        .filter(Package::id.eq(current.package_id))
        .first()
        .await?;
    let target_package = Package::query().filter(Package::id.eq(item.ref_id)).first().await?;

    Ok(match (current_package, target_package) {
        (Some(current), Some(target)) => target.price_1m > current.price_1m,
        _ => false,
    })
}

/// Remaining value of the old package converted to whole days on the new
/// package at the new package's daily rate.
async fn prorata_credit_days(current: &Subscription, item: &InvoiceItem, remaining_days: i64) -> laravel::Result<i64> {
    if remaining_days <= 0 || current.period_months <= 0 {
        return Ok(0);
    }
    let target = Package::query().filter(Package::id.eq(item.ref_id)).first().await?;

    let Some(target) = target else {
        return Ok(0);
    };

    let old_daily = current.price_snapshot as f64 / (current.period_months as f64 * 30.0);
    let new_daily = target.price_1m as f64 / 30.0;
    if new_daily <= 0.0 {
        return Ok(0);
    }
    Ok((old_daily * remaining_days as f64 / new_daily).floor() as i64)
}

async fn activate_addon(tenant: &Tenant, item: &InvoiceItem, now: Timestamp) -> laravel::Result<()> {
    let addon = Addon::query().filter(Addon::id.eq(item.ref_id)).first().await?;
    let Some(addon) = addon else {
        return Ok(());
    };

    if addon.kind == crate::models::AddonKind::OneTime {
        // One-time add-ons are fulfilled manually by the platform team;
        // the verified invoice is the record, and Super Admin is notified.
        notifications::notify_super_admins(
            "addon_one_time",
            "Add-on sekali bayar terverifikasi",
            &format!(
                "{} membeli add-on {} (sekali bayar). Perlu tindak lanjut manual.",
                tenant.company_name, addon.name
            ),
            Some(&format!("/superadmin/tenants/{}", tenant.id)),
        )
        .await?;
        return Ok(());
    }

    // Renewal extends from the current end when the same add-on is active.
    let existing = TenantAddon::query()
        .filter(TenantAddon::tenant_id.eq(tenant.id) & TenantAddon::addon_id.eq(addon.id))
        .order_by(TenantAddon::id.desc())
        .get()
        .await?
        .into_iter()
        .find(|row| row.is_active_at(now));

    let ends_at = match &existing {
        Some(row) => row
            .ends_at
            .unwrap_or(now)
            .plus((item.period_months * item.qty.max(1)).months()),
        None => now.plus((item.period_months * item.qty.max(1)).months()),
    };

    create!(TenantAddon {
        tenant_id: tenant.id,
        addon_id: addon.id,
        invoice_item_id: Some(item.id),
        period_months: item.period_months,
        starts_at: now,
        ends_at: Some(ends_at),
    })
    .await?;

    Ok(())
}

pub async fn reject_invoice(invoice: &mut Invoice, reason: &str) -> laravel::Result<Result<(), String>> {
    if invoice.status != InvoiceStatus::WaitingVerification {
        return Ok(Err("Hanya invoice menunggu verifikasi yang dapat ditolak.".to_owned()));
    }

    update!(invoice {
        status: InvoiceStatus::Rejected,
        rejection_reason: Some(reason.to_owned()),
    })
    .await?;

    let tenant = Tenant::query().filter(Tenant::id.eq(invoice.tenant_id)).first().await?;
    if let Some(tenant) = tenant {
        notifications::notify_tenant(
            &tenant,
            "invoice_rejected",
            "Pembayaran ditolak",
            &format!("Invoice {} ditolak: {}", invoice.number, reason),
            Some(&format!("/app/langganan/invoice/{}", invoice.id)),
        )
        .await?;
    }

    Ok(Ok(()))
}

/// Start the free trial for a freshly registered tenant on the Starter
/// package (the lowest active package by sort order).
pub async fn start_trial(tenant: &Tenant) -> laravel::Result<Subscription> {
    let package = Package::query()
        .filter(Package::is_active.eq(true))
        .order_by(Package::sort_order.asc())
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    let now = laravel::now().timestamp();
    let ends_at = now.plus(settings::trial_days().await?.days());

    let subscription = create!(Subscription {
        tenant_id: tenant.id,
        package_id: package.id,
        status: SubscriptionStatus::Trial,
        source: SubscriptionSource::Trial,
        period_months: 0,
        price_snapshot: 0,
        starts_at: now,
        ends_at: ends_at.clone(),
        trial_ends_at: Some(ends_at),
    })
    .await?;

    Ok(subscription)
}
