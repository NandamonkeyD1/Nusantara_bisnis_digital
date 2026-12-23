use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::prelude::*;

use crate::models::{InvoiceItemKind, ProfessionalService, ServiceOrder, User};
use crate::services::{billing, settings};

use super::present;

pub async fn index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;

    let services = ProfessionalService::query()
        .filter(ProfessionalService::is_active.eq(true))
        .order_by(ProfessionalService::sort_order)
        .get()
        .await?;

    let orders = ServiceOrder::query()
        .filter(ServiceOrder::tenant_id.eq(tenant.id))
        .order_by(ServiceOrder::created_at.desc())
        .get()
        .await?;
    let mut order_rows = Vec::new();
    for order in &orders {
        let service_name = ProfessionalService::query()
            .filter(ProfessionalService::id.eq(order.professional_service_id))
            .first()
            .await?
            .map(|service| service.name)
            .unwrap_or_else(|| "-".to_owned());
        order_rows.push(present::service_order_props(order, &service_name));
    }

    Ok(inertia::render(
        "App/ServicesPro",
        props! {
            tenant => present::tenant_props(&tenant),
            services => services.iter().map(present::professional_service_props).collect::<Vec<_>>(),
            orders => order_rows,
            wa_center_link => settings::wa_center_link("Halo, saya ingin bertanya tentang layanan profesional.").await?,
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct OrderForm {
    service_id: u64,
    qty: Option<i32>,
}

pub async fn order(auth: Authenticated<User>, Valid(form): Valid<OrderForm>) -> laravel::Result<Redirect> {
    if let Err(redirect) = super::guard_email_verified(&auth).await? {
        return Ok(redirect);
    }
    let tenant = super::own_tenant(&auth).await?;

    let cart = [billing::CartItem {
        kind: InvoiceItemKind::Service,
        ref_id: form.service_id,
        period_months: 0,
        qty: form.qty.unwrap_or(1).clamp(1, 20),
    }];

    match billing::create_invoice(&tenant, &cart).await? {
        Ok(invoice) => {
            laravel::inertia::flash(
                "success",
                format!(
                    "Invoice {} dibuat untuk layanan profesional. Selesaikan pembayaran untuk memulai pengerjaan.",
                    invoice.number
                ),
            )?;
            Ok(Redirect::to(format!("/app/langganan/invoice/{}", invoice.id)))
        }
        Err(message) => super::back_with_error(&message),
    }
}
