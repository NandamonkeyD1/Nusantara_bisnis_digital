use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;

use crate::http::handlers::app::present;
use crate::models::{ProfessionalService, ServiceOrder, ServiceOrderStatus, Tenant, User};
use crate::services::{notifications, slug};

fn back_with_flash(key: &str, message: &str) -> laravel::Result<Redirect> {
    laravel::inertia::flash(key, message)?;
    Ok(Redirect::back())
}

#[derive(Serialize)]
struct OrderRow {
    id: u64,
    company_name: String,
    service_name: String,
    status: String,
    status_label: String,
    notes: Option<String>,
    created_at: Option<String>,
}

pub async fn index() -> laravel::Result<Response> {
    let services = ProfessionalService::query()
        .order_by(ProfessionalService::sort_order)
        .get()
        .await?;

    let orders = ServiceOrder::query()
        .order_by(ServiceOrder::created_at.desc())
        .paginate(20)
        .await?;

    let mut companies: std::collections::HashMap<u64, String> = std::collections::HashMap::new();
    let mut service_names: std::collections::HashMap<u64, String> = std::collections::HashMap::new();
    for order in orders.items() {
        if let Some(tenant) = Tenant::query().filter(Tenant::id.eq(order.tenant_id)).first().await? {
            companies.insert(order.id, tenant.company_name);
        }
        if let Some(service) = ProfessionalService::query()
            .filter(ProfessionalService::id.eq(order.professional_service_id))
            .first()
            .await?
        {
            service_names.insert(order.id, service.name);
        }
    }

    let order_rows = orders.map(|order| OrderRow {
        id: order.id,
        company_name: companies.get(&order.id).cloned().unwrap_or_default(),
        service_name: service_names.get(&order.id).cloned().unwrap_or_default(),
        status: order.status.value().to_owned(),
        status_label: order.status.label().to_owned(),
        notes: order.notes.clone(),
        created_at: Some(present::ts(&order.created_at)),
    });

    Ok(inertia::render(
        "SuperAdmin/Services",
        props! {
            services => services.iter().map(present::professional_service_props).collect::<Vec<_>>(),
            orders => order_rows,
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct ServiceForm {
    #[validate(required, max_length(160))]
    name: String,
    #[validate(max_length(500))]
    description: Option<String>,
    price: u64,
    #[validate(max_length(120))]
    price_label: Option<String>,
    #[serde(default)]
    is_active: bool,
    sort_order: Option<i32>,
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

pub async fn store(_auth: Authenticated<User>, Valid(form): Valid<ServiceForm>) -> laravel::Result<Redirect> {
    let service_slug = slug::slugify(&form.name);
    if ProfessionalService::query()
        .filter(ProfessionalService::slug.eq(service_slug.clone()))
        .exists()
        .await?
    {
        return back_with_flash("error", "Layanan dengan nama serupa sudah ada.");
    }

    create!(ProfessionalService {
        slug: service_slug,
        name: form.name.trim().to_owned(),
        description: clean(form.description.clone()),
        price: form.price,
        price_label: clean(form.price_label.clone()),
        is_active: form.is_active,
        sort_order: form.sort_order.unwrap_or(0),
    })
    .await?;

    back_with_flash("success", "Layanan profesional ditambahkan.")
}

async fn find_service(id: u64) -> laravel::Result<ProfessionalService> {
    ProfessionalService::query()
        .filter(ProfessionalService::id.eq(id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn update(
    _auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<ServiceForm>,
) -> laravel::Result<Redirect> {
    let mut service = find_service(id).await?;

    update!(service {
        name: form.name.trim().to_owned(),
        description: clean(form.description.clone()),
        price: form.price,
        price_label: clean(form.price_label.clone()),
        is_active: form.is_active,
        sort_order: form.sort_order.unwrap_or(service.sort_order),
    })
    .await?;

    back_with_flash("success", "Layanan profesional tersimpan.")
}

pub async fn destroy(_auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let mut service = find_service(id).await?;
    update!(service { is_active: false }).await?;
    back_with_flash("success", "Layanan profesional dinonaktifkan.")
}

#[laravel::input]
#[validate(authenticated)]
pub struct OrderStatusForm {
    #[validate(required, max_length(20))]
    status: String,
    #[validate(max_length(1000))]
    notes: Option<String>,
}

pub async fn update_order(
    _auth: Authenticated<User>,
    Params(id): Params<u64>,
    Valid(form): Valid<OrderStatusForm>,
) -> laravel::Result<Redirect> {
    let mut order = ServiceOrder::query()
        .filter(ServiceOrder::id.eq(id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;

    let status = match form.status.as_str() {
        "pending" => ServiceOrderStatus::Pending,
        "active" => ServiceOrderStatus::Active,
        "in_progress" => ServiceOrderStatus::InProgress,
        "completed" => ServiceOrderStatus::Completed,
        "cancelled" => ServiceOrderStatus::Cancelled,
        _ => return back_with_flash("error", "Status order tidak valid."),
    };

    update!(order {
        status,
        notes: clean(form.notes.clone()).or_else(|| order.notes.clone()),
    })
    .await?;

    if let Some(tenant) = Tenant::query().filter(Tenant::id.eq(order.tenant_id)).first().await? {
        notifications::notify_tenant(
            &tenant,
            "service_order",
            "Status layanan profesional diperbarui",
            &format!("Order layanan profesional Anda kini berstatus {}.", status.label()),
            Some("/app/layanan-profesional"),
        )
        .await?;
    }

    back_with_flash("success", "Status order diperbarui.")
}
