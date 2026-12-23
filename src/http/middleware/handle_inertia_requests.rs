use laravel::inertia::{self, Props, props};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{ContactMessage, Invoice, InvoiceStatus, Notification, Tenant, User};
use crate::services::entitlements;

pub struct HandleInertiaRequests;

#[derive(Serialize)]
struct AuthUser {
    id: u64,
    name: String,
    email: String,
    role: String,
    home_path: String,
    website_label: String,
    website_href: String,
    tenant_slug: Option<String>,
    company_name: Option<String>,
    subscription_state: Option<String>,
    subscription_label: Option<String>,
    notifications_unread: u64,
    messages_unread: u64,
    invoices_waiting: u64,
    email_verified: bool,
    email_verification_required: bool,
    email_delivery_configured: bool,
}

impl inertia::Middleware for HandleInertiaRequests {
    async fn share(&self, request: &Request) -> laravel::Result<Props> {
        let user: Option<User> = request.user().await?;

        let auth_user = match &user {
            Some(user) => {
                let tenant = if user.is_tenant_admin() {
                    Tenant::query()
                        .filter(Tenant::owner_user_id.eq(user.id))
                        .first()
                        .await?
                } else {
                    None
                };

                let (website_href, subscription_state, subscription_label) = match &tenant {
                    Some(tenant) => {
                        let website = crate::services::provisioning::website_for_tenant(tenant.id).await?;
                        let href = match website {
                            Some(website) if website.is_published => tenant.site_path(),
                            _ => "/app/pratinjau".to_owned(),
                        };
                        let state = entitlements::access_state(tenant).await?;
                        (href, Some(state.value().to_owned()), Some(state.label().to_owned()))
                    }
                    None => ("/".to_owned(), None, None),
                };

                let notifications_unread = Notification::query()
                    .filter(Notification::user_id.eq(user.id) & Notification::is_read.eq(false))
                    .count()
                    .await?;

                let messages_unread = match &tenant {
                    Some(tenant) => {
                        ContactMessage::query()
                            .filter(ContactMessage::tenant_id.eq(tenant.id) & ContactMessage::is_read.eq(false))
                            .count()
                            .await?
                    }
                    None => 0,
                };

                let invoices_waiting = if user.is_super_admin() {
                    Invoice::query()
                        .filter(Invoice::status.eq(InvoiceStatus::WaitingVerification))
                        .count()
                        .await?
                } else {
                    0
                };

                Some(AuthUser {
                    id: user.id,
                    name: user.name.clone(),
                    email: user.email.clone(),
                    role: user.role.value().to_owned(),
                    home_path: user.home_path().to_owned(),
                    website_label: if user.is_tenant_admin() {
                        "Website Saya".to_owned()
                    } else {
                        "Lihat Website".to_owned()
                    },
                    website_href,
                    tenant_slug: tenant.as_ref().map(|tenant| tenant.slug.clone()),
                    company_name: tenant.as_ref().map(|tenant| tenant.company_name.clone()),
                    subscription_state,
                    subscription_label,
                    notifications_unread,
                    messages_unread,
                    invoices_waiting,
                    email_verified: user.email_verified_at.is_some(),
                    email_verification_required: crate::services::settings::require_email_verification().await?,
                    email_delivery_configured: crate::services::settings::email_delivery_configured(),
                })
            }
            None => None,
        };

        let menus = match &user {
            Some(user) => crate::services::menus::accessible_menus(user).await?,
            None => Vec::new(),
        };

        Ok(props! {
            name => laravel::config().app.name.clone(),
            auth => serde_json::json!({ "user": auth_user }),
            menus => menus,
            status => request.session().ok().and_then(|session| session.get::<String>("status")),
        })
    }

    fn error_page(&self) -> Option<&str> {
        Some("Error")
    }
}
