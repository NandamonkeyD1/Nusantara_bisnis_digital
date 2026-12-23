use laravel::model::{BelongsTo, Faker, HasMany, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::Tenant;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum InvoiceStatus {
    PendingPayment,
    WaitingVerification,
    Verified,
    Rejected,
    Expired,
    Refunded,
}

impl InvoiceStatus {
    pub fn value(self) -> &'static str {
        match self {
            InvoiceStatus::PendingPayment => "pending_payment",
            InvoiceStatus::WaitingVerification => "waiting_verification",
            InvoiceStatus::Verified => "verified",
            InvoiceStatus::Rejected => "rejected",
            InvoiceStatus::Expired => "expired",
            InvoiceStatus::Refunded => "refunded",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            InvoiceStatus::PendingPayment => "Menunggu Pembayaran",
            InvoiceStatus::WaitingVerification => "Menunggu Verifikasi",
            InvoiceStatus::Verified => "Terverifikasi",
            InvoiceStatus::Rejected => "Ditolak",
            InvoiceStatus::Expired => "Kedaluwarsa",
            InvoiceStatus::Refunded => "Dikembalikan",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum InvoiceItemKind {
    Package,
    Addon,
    Service,
}

impl InvoiceItemKind {
    pub fn value(self) -> &'static str {
        match self {
            InvoiceItemKind::Package => "package",
            InvoiceItemKind::Addon => "addon",
            InvoiceItemKind::Service => "service",
        }
    }
}

#[model]
pub struct Invoice {
    pub id: u64,
    pub tenant_id: u64,
    pub number: String,
    #[default]
    pub status: InvoiceStatus,
    #[default]
    pub subtotal: u64,
    #[default]
    pub total: u64,
    pub due_at: Option<Timestamp>,
    pub proof_path: Option<String>,
    pub proof_uploaded_at: Option<Timestamp>,
    pub verified_by: Option<u64>,
    pub verified_at: Option<Timestamp>,
    pub rejection_reason: Option<String>,
    pub notes: Option<String>,
    /// Kredit sisa hari trial yang akan/didapat tenant dari invoice ini
    /// (pratinjau saat invoice dibuat, nilai final saat terverifikasi).
    #[default]
    pub trial_credit_days: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub tenant: BelongsTo<Tenant>,

    #[has_many]
    pub items: HasMany<InvoiceItem>,
}

impl Invoice {
    pub fn effective_status(&self, now: Timestamp) -> InvoiceStatus {
        match self.status {
            InvoiceStatus::PendingPayment if self.due_at.map(|due| due <= now).unwrap_or(false) => {
                InvoiceStatus::Expired
            }
            status => status,
        }
    }
}

#[model]
pub struct InvoiceItem {
    pub id: u64,
    pub invoice_id: u64,
    #[default]
    pub kind: InvoiceItemKind,
    pub ref_id: u64,
    pub label: String,
    #[default]
    pub period_months: i32,
    #[default]
    pub unit_price: u64,
    #[default]
    pub qty: i32,
    #[default]
    pub amount: u64,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub invoice: BelongsTo<Invoice>,
}

#[factory(Invoice)]
pub struct InvoiceFactory;

impl InvoiceFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<Invoice> {
        create!(Invoice {
            tenant: Tenant::factory(),
            number: format!("INV-TEST-{}", fake.number(1000..=9999)),
            status: InvoiceStatus::PendingPayment,
            subtotal: 59_000,
            total: 59_000,
        })
    }
}
