use laravel::auth::Authenticated;
use laravel::http::UploadedFile;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::{Addon, Invoice, InvoiceItem, Package, Subscription, Tenant, TenantAddon, User};
use crate::services::{billing, settings};

use super::present;

pub async fn index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    let packages = Package::query()
        .filter(Package::is_active.eq(true))
        .order_by(Package::sort_order)
        .get()
        .await?;

    let addons = Addon::query()
        .filter(Addon::is_active.eq(true) & Addon::is_sellable.eq(true))
        .order_by(Addon::sort_order)
        .get()
        .await?;

    let tenant_addons = tenant_addon_rows(&tenant).await?;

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
        invoice_rows.push(present::invoice_props(invoice, &items, None));
    }

    Ok(inertia::render(
        "App/Billing",
        props! {
            tenant => present::tenant_props(&tenant),
            entitlement => present::entitlement_props(&entitlement),
            packages => packages.iter().map(present::package_props).collect::<Vec<_>>(),
            addons => addons.iter().map(present::addon_props).collect::<Vec<_>>(),
            tenant_addons => tenant_addons,
            subscriptions => subscription_rows,
            invoices => invoice_rows,
            trial_credit_days => billing::trial_credit_days(&tenant).await?,
            wa_center_link => settings::wa_center_link("Halo, saya ingin konfirmasi pembayaran Nusantara Bisnis Digital.").await?,
        },
    )
    .into_response())
}

async fn tenant_addon_rows(tenant: &Tenant) -> laravel::Result<Vec<present::TenantAddonProps>> {
    let rows = TenantAddon::query()
        .filter(TenantAddon::tenant_id.eq(tenant.id))
        .order_by(TenantAddon::created_at.desc())
        .get()
        .await?;
    let mut out = Vec::new();
    for row in &rows {
        if let Some(addon) = Addon::query().filter(Addon::id.eq(row.addon_id)).first().await? {
            out.push(present::tenant_addon_props(row, &addon));
        }
    }
    Ok(out)
}

#[laravel::input]
#[validate(authenticated)]
pub struct CheckoutForm {
    package_id: Option<u64>,
    period_months: Option<i32>,
    #[serde(default)]
    addon_ids: Vec<u64>,
    #[serde(default)]
    addon_periods: Vec<i32>,
}

pub async fn checkout(auth: Authenticated<User>, Valid(form): Valid<CheckoutForm>) -> laravel::Result<Redirect> {
    if let Err(redirect) = super::guard_email_verified(&auth).await? {
        return Ok(redirect);
    }
    let tenant = super::own_tenant(&auth).await?;

    let mut cart: Vec<billing::CartItem> = Vec::new();
    if let (Some(package_id), Some(period)) = (form.package_id, form.period_months) {
        cart.push(billing::CartItem {
            kind: crate::models::InvoiceItemKind::Package,
            ref_id: package_id,
            period_months: period,
            qty: 1,
        });
    }
    for (index, addon_id) in form.addon_ids.iter().enumerate() {
        cart.push(billing::CartItem {
            kind: crate::models::InvoiceItemKind::Addon,
            ref_id: *addon_id,
            period_months: form.addon_periods.get(index).copied().unwrap_or(1),
            qty: 1,
        });
    }

    if cart.is_empty() {
        return super::back_with_error("Pilih paket atau add-on terlebih dahulu.");
    }

    match billing::create_invoice(&tenant, &cart).await? {
        Ok(invoice) => {
            laravel::inertia::flash(
                "success",
                format!(
                    "Invoice {} dibuat. Silakan lakukan pembayaran lalu unggah bukti.",
                    invoice.number
                ),
            )?;
            Ok(Redirect::to(format!("/app/langganan/invoice/{}", invoice.id)))
        }
        Err(message) => super::back_with_error(&message),
    }
}

async fn own_invoice(tenant: &Tenant, id: u64) -> laravel::Result<Invoice> {
    Invoice::query()
        .filter(Invoice::id.eq(id) & Invoice::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn invoice_show(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let invoice = own_invoice(&tenant, id).await?;
    let items = InvoiceItem::query()
        .filter(InvoiceItem::invoice_id.eq(invoice.id))
        .get()
        .await?;

    Ok(inertia::render(
        "App/Invoice",
        props! {
            tenant => present::tenant_props(&tenant),
            invoice => present::invoice_props(&invoice, &items, Some(tenant.company_name.clone())),
            wa_center_link => settings::wa_center_link(&format!("Halo, saya ingin konfirmasi pembayaran invoice {}.", invoice.number)).await?,
        },
    )
    .into_response())
}

/// Serve a payment proof to its owner tenant or a super admin. Proofs
/// live on the private disk; legacy files still on the public disk are
/// read through until the storage migration moves them.
pub async fn proof_file(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Response> {
    let invoice = Invoice::query()
        .filter(Invoice::id.eq(id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    if !auth.is_super_admin() {
        let tenant = super::own_tenant(&auth).await?;
        if invoice.tenant_id != tenant.id {
            return Err(laravel::abort(404));
        }
    }

    let Some(path) = invoice.proof_path.clone() else {
        return Err(laravel::abort(404));
    };

    let local = laravel::storage::disk("local")?;
    if local.exists(&path).await? {
        return Ok(local.response(&path)?.into_response());
    }

    // Legacy proof uploaded before the private-disk move.
    let public = laravel::storage::disk("public")?;
    if public.exists(&path).await? {
        let bytes = public.get(&path).await?;
        let content_type = match path.rsplit('.').next().unwrap_or("").to_lowercase().as_str() {
            "jpg" | "jpeg" => "image/jpeg",
            "webp" => "image/webp",
            "pdf" => "application/pdf",
            _ => "image/png",
        };
        return Ok(bytes
            .with_header("content-type", content_type)
            .with_header("cache-control", "private, max-age=300"));
    }

    Err(laravel::abort(404))
}

#[laravel::input]
#[validate(authenticated)]
pub struct ProofForm {
    #[validate(
        mimes("jpg", "jpeg", "png", "webp", "pdf").message("Bukti pembayaran harus berupa gambar JPG/PNG/WebP atau PDF yang valid."),
        max_kilobytes(5120).message("Ukuran bukti pembayaran maksimal 5 MB."),
        label = "bukti pembayaran"
    )]
    proof: Option<UploadedFile>,
}

pub async fn upload_proof(
    auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<ProofForm>,
) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut invoice = own_invoice(&tenant, id).await?;

    let Some(file) = form.proof else {
        return super::back_with_error("Pilih berkas bukti pembayaran.");
    };

    let proof_path = crate::services::umkm::store_upload_private(file, &format!("proofs/{}", tenant.id)).await?;
    match billing::upload_proof(&mut invoice, proof_path).await? {
        Ok(()) => super::back_with_flash(
            "success",
            &format!(
                "Bukti pembayaran invoice {} terkirim, menunggu verifikasi tim kami.",
                invoice.number
            ),
        ),
        Err(message) => super::back_with_error(&message),
    }
}
