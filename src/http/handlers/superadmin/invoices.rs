use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::http::handlers::app::present;
use crate::models::{Invoice, InvoiceItem, InvoiceStatus, Tenant, User};
use crate::services::billing;

fn back_with_flash(key: &str, message: &str) -> laravel::Result<Redirect> {
    laravel::inertia::flash(key, message)?;
    Ok(Redirect::back())
}

#[laravel::query]
pub struct IndexQuery {
    pub status: Option<String>,
    pub search: Option<String>,
}

pub async fn index(Query(query): Query<IndexQuery>) -> laravel::Result<Response> {
    let mut builder = Invoice::query();
    if let Some(status) = query.status.as_deref().filter(|term| !term.is_empty()) {
        let status = match status {
            "pending_payment" => Some(InvoiceStatus::PendingPayment),
            "waiting_verification" => Some(InvoiceStatus::WaitingVerification),
            "verified" => Some(InvoiceStatus::Verified),
            "rejected" => Some(InvoiceStatus::Rejected),
            "expired" => Some(InvoiceStatus::Expired),
            "refunded" => Some(InvoiceStatus::Refunded),
            _ => None,
        };
        if let Some(status) = status {
            builder = builder.filter(Invoice::status.eq(status));
        }
    }
    if let Some(search) = query.search.as_deref().filter(|term| !term.is_empty()) {
        builder = builder.filter(Invoice::number.contains(search));
    }

    let page = builder.order_by(Invoice::created_at.desc()).paginate(20).await?;

    let mut companies: std::collections::HashMap<u64, String> = std::collections::HashMap::new();
    let mut items_by_invoice: std::collections::HashMap<u64, Vec<InvoiceItem>> =
        std::collections::HashMap::new();
    for invoice in page.items() {
        if let Some(tenant) = Tenant::query().filter(Tenant::id.eq(invoice.tenant_id)).first().await? {
            companies.insert(invoice.id, tenant.company_name);
        }
        let items = InvoiceItem::query()
            .filter(InvoiceItem::invoice_id.eq(invoice.id))
            .get()
            .await?;
        items_by_invoice.insert(invoice.id, items);
    }

    let invoices = page.map(|invoice| {
        let items = items_by_invoice.get(&invoice.id).cloned().unwrap_or_default();
        present::invoice_props(&invoice, &items, companies.get(&invoice.id).cloned())
    });

    Ok(inertia::render(
        "SuperAdmin/Invoices",
        props! {
            invoices => invoices,
            filters => serde_json::json!({
                "status": query.status.unwrap_or_default(),
                "search": query.search.unwrap_or_default(),
            }),
        },
    )
    .into_response())
}

async fn find_invoice(id: u64) -> laravel::Result<Invoice> {
    Invoice::query()
        .filter(Invoice::id.eq(id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn show(Params(id): Params<u64>) -> laravel::Result<Response> {
    let invoice = find_invoice(id).await?;
    let tenant = Tenant::query()
        .filter(Tenant::id.eq(invoice.tenant_id))
        .first()
        .await?;
    let items = InvoiceItem::query()
        .filter(InvoiceItem::invoice_id.eq(invoice.id))
        .get()
        .await?;

    Ok(inertia::render(
        "SuperAdmin/InvoiceDetail",
        props! {
            invoice => present::invoice_props(
                &invoice,
                &items,
                tenant.as_ref().map(|tenant| tenant.company_name.clone()),
            ),
            tenant => tenant.as_ref().map(present::tenant_props),
        },
    )
    .into_response())
}

pub async fn verify(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let mut invoice = find_invoice(id).await?;
    match billing::verify_invoice(&mut invoice, &auth).await? {
        Ok(()) => back_with_flash("success", "Pembayaran terverifikasi. Langganan tenant aktif."),
        Err(message) => back_with_flash("error", &message),
    }
}

#[laravel::input]
#[validate(authenticated)]
pub struct RejectForm {
    #[validate(required, max_length(500))]
    reason: String,
}

pub async fn reject(
    _auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<RejectForm>,
) -> laravel::Result<Redirect> {
    let mut invoice = find_invoice(id).await?;
    match billing::reject_invoice(&mut invoice, form.reason.trim()).await? {
        Ok(()) => back_with_flash("success", "Pembayaran ditolak. Tenant dapat mengunggah bukti baru."),
        Err(message) => back_with_flash("error", &message),
    }
}

pub async fn refund(_auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let mut invoice = find_invoice(id).await?;
    if invoice.status != InvoiceStatus::Verified {
        return back_with_flash("error", "Hanya invoice terverifikasi yang dapat ditandai refund.");
    }
    laravel::model::update!(invoice { status: InvoiceStatus::Refunded }).await?;
    back_with_flash("success", "Invoice ditandai Refunded.")
}
