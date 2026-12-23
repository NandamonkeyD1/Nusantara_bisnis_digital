use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Invoice, Tenant};

#[model]
pub struct ProfessionalService {
    pub id: u64,
    pub slug: String,
    pub name: String,
    pub description: Option<String>,
    #[default]
    pub price: u64,
    pub price_label: Option<String>,
    #[default]
    pub is_active: bool,
    #[default]
    pub sort_order: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum ServiceOrderStatus {
    Pending,
    Active,
    InProgress,
    Completed,
    Cancelled,
}

impl ServiceOrderStatus {
    pub fn value(self) -> &'static str {
        match self {
            ServiceOrderStatus::Pending => "pending",
            ServiceOrderStatus::Active => "active",
            ServiceOrderStatus::InProgress => "in_progress",
            ServiceOrderStatus::Completed => "completed",
            ServiceOrderStatus::Cancelled => "cancelled",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            ServiceOrderStatus::Pending => "Menunggu",
            ServiceOrderStatus::Active => "Aktif",
            ServiceOrderStatus::InProgress => "Dikerjakan",
            ServiceOrderStatus::Completed => "Selesai",
            ServiceOrderStatus::Cancelled => "Dibatalkan",
        }
    }

    pub fn parse(value: &str) -> Self {
        match value {
            "active" => ServiceOrderStatus::Active,
            "in_progress" => ServiceOrderStatus::InProgress,
            "completed" => ServiceOrderStatus::Completed,
            "cancelled" => ServiceOrderStatus::Cancelled,
            _ => ServiceOrderStatus::Pending,
        }
    }
}

#[model]
pub struct ServiceOrder {
    pub id: u64,
    pub tenant_id: u64,
    pub professional_service_id: u64,
    pub invoice_id: Option<u64>,
    #[default]
    pub status: ServiceOrderStatus,
    pub notes: Option<String>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,

    #[belongs_to]
    pub professional_service: BelongsTo<ProfessionalService>,

    #[belongs_to]
    pub invoice: BelongsTo<Option<Invoice>>,
}

#[factory(ProfessionalService)]
pub struct ProfessionalServiceFactory;

impl ProfessionalServiceFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<ProfessionalService> {
        let name = fake.word();
        create!(ProfessionalService {
            slug: crate::services::slug::slugify(&name),
            name,
            price: 150_000,
            is_active: true,
        })
    }
}
