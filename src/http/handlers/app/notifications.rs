use laravel::auth::Authenticated;
use laravel::inertia::{self, props};
use laravel::model::update;
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{Notification, User};

use super::present::ts;

#[derive(Serialize)]
struct NotificationProps {
    id: u64,
    title: String,
    body: String,
    link: Option<String>,
    is_read: bool,
    created_at: Option<String>,
}

fn notification_props(notification: &Notification) -> NotificationProps {
    NotificationProps {
        id: notification.id,
        title: notification.title.clone(),
        body: notification.body.clone().unwrap_or_default(),
        link: notification.link.clone(),
        is_read: notification.is_read,
        created_at: Some(ts(&notification.created_at)),
    }
}

pub async fn index(auth: Authenticated<User>) -> laravel::Result<Response> {
    let tenant = super::own_tenant(&auth).await?;

    let notifications = Notification::query()
        .filter(Notification::user_id.eq(auth.id))
        .order_by(Notification::created_at.desc())
        .paginate(20)
        .await?
        .map(|notification| notification_props(&notification));

    Ok(inertia::render(
        "App/Notifications",
        props! {
            tenant => super::present::tenant_props(&tenant),
            notifications => notifications,
            base_path => "/app/notifikasi",
            scope_label => tenant.company_name.clone(),
        },
    )
    .into_response())
}

pub async fn mark_read(auth: Authenticated<User>, Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let mut notification = Notification::query()
        .filter(Notification::id.eq(id) & Notification::user_id.eq(auth.id))
        .first()
        .await?
        .ok_or_else(|| laravel::abort(404))?;
    update!(notification { is_read: true }).await?;
    super::back_with_flash("success", "Notifikasi ditandai sudah dibaca.")
}

pub async fn mark_all_read(auth: Authenticated<User>) -> laravel::Result<Redirect> {
    let notifications = Notification::query()
        .filter(Notification::user_id.eq(auth.id) & Notification::is_read.eq(false))
        .get()
        .await?;
    for mut notification in notifications {
        update!(notification { is_read: true }).await?;
    }
    super::back_with_flash("success", "Semua notifikasi ditandai sudah dibaca.")
}
