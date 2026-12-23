use laravel::model::create;

use crate::models::{Notification, Tenant, User, UserRole};

pub async fn notify_tenant(tenant: &Tenant, kind: &str, title: &str, body: &str, link: Option<&str>) -> laravel::Result<()> {
    create!(Notification {
        tenant_id: Some(tenant.id),
        user_id: Some(tenant.owner_user_id),
        r#type: kind.to_owned(),
        title: title.to_owned(),
        body: Some(body.to_owned()),
        link: link.map(str::to_owned),
    })
    .await?;
    Ok(())
}

pub async fn notify_super_admins(kind: &str, title: &str, body: &str, link: Option<&str>) -> laravel::Result<()> {
    let admins = User::query().filter(User::role.eq(UserRole::SuperAdmin)).get().await?;
    for admin in admins {
        create!(Notification {
            tenant_id: None,
            user_id: Some(admin.id),
            r#type: kind.to_owned(),
            title: title.to_owned(),
            body: Some(body.to_owned()),
            link: link.map(str::to_owned),
        })
        .await?;
    }
    Ok(())
}
