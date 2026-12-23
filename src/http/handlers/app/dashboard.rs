use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{ContactMessage, Invoice, Notification, User};
use crate::services::settings;

use super::present::{self, ts};

#[derive(Serialize)]
struct MessagePreview {
    id: u64,
    name: String,
    is_read: bool,
    created_at: Option<String>,
}

#[derive(Serialize)]
struct NotificationPreview {
    id: u64,
    title: String,
    body: String,
    is_read: bool,
    created_at: Option<String>,
}

#[derive(Serialize)]
struct InvoicePreview {
    id: u64,
    number: String,
    status: String,
    status_label: String,
    total_label: String,
    due_at: Option<String>,
}

pub async fn show(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;
    let website = super::own_website(&tenant).await?;
    let template = super::own_template(&website).await?;
    let entitlement = super::own_entitlement(&tenant).await?;

    let messages = ContactMessage::query()
        .filter(ContactMessage::tenant_id.eq(tenant.id))
        .order_by(ContactMessage::created_at.desc())
        .get()
        .await?;
    let unread_messages = messages.iter().filter(|message| !message.is_read).count() as u64;

    let notifications = Notification::query()
        .filter(Notification::user_id.eq(auth.id))
        .order_by(Notification::created_at.desc())
        .get()
        .await?;

    let invoices = Invoice::query()
        .filter(Invoice::tenant_id.eq(tenant.id))
        .order_by(Invoice::created_at.desc())
        .get()
        .await?;

    Ok(inertia::render(
        "App/Dashboard",
        props! {
            tenant => present::tenant_props(&tenant),
            website => present::website_props(&website, &template),
            template => present::template_props(&template, &entitlement),
            entitlement => present::entitlement_props(&entitlement),
            subscription => entitlement.subscription.as_ref().map(|subscription| {
                present::subscription_props(
                    subscription,
                    entitlement.package.as_ref().map(|package| package.name.as_str()).unwrap_or("-"),
                )
            }),
            messages => messages.iter().take(5).map(|message| MessagePreview {
                id: message.id,
                name: message.name.clone(),
                is_read: message.is_read,
                created_at: Some(ts(&message.created_at)),
            }).collect::<Vec<_>>(),
            unread_messages => unread_messages,
            notifications => notifications.iter().take(5).map(|notification| NotificationPreview {
                id: notification.id,
                title: notification.title.clone(),
                body: notification.body.clone().unwrap_or_default(),
                is_read: notification.is_read,
                created_at: Some(ts(&notification.created_at)),
            }).collect::<Vec<_>>(),
            invoices => invoices.iter().take(5).map(|invoice| {
                let effective = invoice.effective_status(laravel::now().timestamp());
                InvoicePreview {
                    id: invoice.id,
                    number: invoice.number.clone(),
                    status: effective.value().to_owned(),
                    status_label: effective.label().to_owned(),
                    total_label: crate::services::entitlements::format_rupiah(invoice.total),
                    due_at: present::odate(&invoice.due_at),
                }
            }).collect::<Vec<_>>(),
            wa_center_link => settings::wa_center_link("Halo, saya butuh bantuan Nusantara Bisnis Digital.").await?,
        },
    )
    .into_response())
}
