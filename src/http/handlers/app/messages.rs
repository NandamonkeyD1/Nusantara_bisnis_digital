use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::model::update;
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{ContactMessage, Tenant, User};

use super::present::ts;

#[derive(Serialize)]
struct MessageProps {
    id: u64,
    name: String,
    email: Option<String>,
    phone: Option<String>,
    message: String,
    is_read: bool,
    created_at: Option<String>,
}

fn message_props(message: &ContactMessage) -> MessageProps {
    MessageProps {
        id: message.id,
        name: message.name.clone(),
        email: message.email.clone(),
        phone: message.phone.clone(),
        message: message.message.clone(),
        is_read: message.is_read,
        created_at: Some(ts(&message.created_at)),
    }
}

pub async fn index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;

    let messages = ContactMessage::query()
        .filter(ContactMessage::tenant_id.eq(tenant.id))
        .order_by(ContactMessage::created_at.desc())
        .paginate(20)
        .await?
        .map(|message| message_props(&message));

    Ok(inertia::render(
        "App/Messages",
        props! {
            tenant => super::present::tenant_props(&tenant),
            messages => messages,
        },
    )
    .into_response())
}

async fn own_message(tenant: &Tenant, id: u64) -> laravel::Result<ContactMessage> {
    ContactMessage::query()
        .filter(ContactMessage::id.eq(id) & ContactMessage::tenant_id.eq(tenant.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))
}

pub async fn mark_read(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let mut message = own_message(&tenant, id).await?;
    update!(message { is_read: true }).await?;
    super::back_with_flash("success", "Pesan ditandai sudah dibaca.")
}

pub async fn destroy(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let tenant = super::own_tenant(&auth).await?;
    let message = own_message(&tenant, id).await?;
    message.delete().await?;
    super::back_with_flash("success", "Pesan dihapus.")
}
