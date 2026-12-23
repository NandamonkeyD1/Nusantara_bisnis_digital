use laravel::inertia::{self, props};
use laravel::model::{create, update};
use laravel::prelude::*;
use serde::Serialize;

use crate::models::{Menu, RoleMenuAccess, User, UserMenuAccess, UserRole};
use crate::services::menus as menu_service;

#[laravel::query]
pub struct IndexQuery {
    pub user_id: Option<u64>,
}

#[derive(Serialize)]
struct MenuRow {
    id: u64,
    key: String,
    label: String,
    path: String,
    icon: Option<String>,
    group_label: Option<String>,
    sort_order: i32,
    is_active: bool,
    role_access: serde_json::Value,
}

#[derive(Serialize)]
struct UserOption {
    id: u64,
    name: String,
    email: String,
    role: String,
}

#[derive(Serialize)]
struct OverrideRow {
    menu_id: u64,
    key: String,
    label: String,
    role_default: bool,
    override_access: Option<bool>,
    effective: bool,
}

pub async fn index(Query(query): Query<IndexQuery>) -> laravel::Result<Response> {
    let menus = menu_service::all_menus().await?;
    let (role_access, user_access) = menu_service::access_rows().await?;

    let rows: Vec<MenuRow> = menus
        .iter()
        .map(|menu| {
            let role_value = |role: UserRole| {
                role_access
                    .iter()
                    .find(|row| row.role == role && row.menu_id == menu.id)
                    .map(|row| row.can_access)
                    .unwrap_or(false)
            };
            MenuRow {
                id: menu.id,
                key: menu.key.clone(),
                label: menu.label.clone(),
                path: menu.path.clone(),
                icon: menu.icon.clone(),
                group_label: menu.group_label.clone(),
                sort_order: menu.sort_order,
                is_active: menu.is_active,
                role_access: serde_json::json!({
                    "umkm": role_value(UserRole::Umkm),
                    "admin": role_value(UserRole::Admin),
                    "super_admin": role_value(UserRole::SuperAdmin),
                }),
            }
        })
        .collect();

    let users: Vec<UserOption> = User::query()
        .order_by(User::name.asc())
        .get()
        .await?
        .into_iter()
        .map(|user| UserOption {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role.value().to_string(),
        })
        .collect();

    let (selected_user, overrides) = match query.user_id {
        Some(user_id) => {
            let user = User::query()
                .filter(User::id.eq(user_id))
                .first()
                .await?
                .or_abort(404)?;
            let overrides: Vec<OverrideRow> = menus
                .iter()
                .map(|menu| {
                    let role_default = role_access
                        .iter()
                        .find(|row| row.role == user.role && row.menu_id == menu.id)
                        .map(|row| row.can_access)
                        .unwrap_or(false);
                    let override_access = user_access
                        .iter()
                        .find(|row| row.user_id == user.id && row.menu_id == menu.id)
                        .map(|row| row.can_access);
                    OverrideRow {
                        menu_id: menu.id,
                        key: menu.key.clone(),
                        label: menu.label.clone(),
                        role_default,
                        override_access,
                        effective: menu_service::effective_access(&user, menu, &role_access, &user_access),
                    }
                })
                .collect();
            (
                Some(serde_json::json!({
                    "id": user.id,
                    "name": user.name,
                    "email": user.email,
                    "role": user.role.value(),
                })),
                overrides,
            )
        }
        None => (None, Vec::new()),
    };

    Ok(inertia::render(
        "SuperAdmin/Menus/Index",
        props! {
            "menus" => rows,
            "users" => users,
            "selectedUser" => selected_user,
            "overrides" => overrides,
        },
    )
    .into_response())
}

#[laravel::input]
#[validate(authenticated)]
pub struct StoreForm {
    #[validate(required, max_length(100), unique(Menu::key), regex(r"\A[a-z0-9._-]+\z"))]
    pub key: String,
    #[validate(required, max_length(255))]
    pub label: String,
    #[validate(required, max_length(255), starts_with("/"), regex(r"\A/[A-Za-z0-9/_-]*\z"))]
    pub path: String,
    #[validate(
        max_length(40),
        one_of(
            "home",
            "building",
            "palette",
            "search",
            "globe",
            "eye",
            "pages",
            "briefcase",
            "cube",
            "folder",
            "photo",
            "star",
            "document",
            "chat",
            "receipt",
            "sparkles",
            "bell",
            "chart",
            "users",
            "puzzle",
            "templates",
            "services",
            "user",
            "user-group",
            "cog",
            "menu",
            "grid"
        )
    )]
    pub icon: Option<String>,
    #[validate(max_length(255))]
    pub group_label: Option<String>,
    pub sort_order: Option<i32>,
}

pub async fn store(Valid(form): Valid<StoreForm>) -> laravel::Result<Redirect> {
    create!(Menu {
        key: &form.key,
        label: &form.label,
        path: &form.path,
        icon: form.icon.clone(),
        group_label: form.group_label.clone(),
        sort_order: form.sort_order.unwrap_or(0),
        is_active: true,
    })
    .await?;

    inertia::flash("success", "Menu berhasil ditambahkan.")?;

    Ok(redirect!(index))
}

#[laravel::input]
#[validate(authenticated)]
pub struct UpdateForm {
    #[validate(required, max_length(255))]
    pub label: String,
    #[validate(required, max_length(255), starts_with("/"), regex(r"\A/[A-Za-z0-9/_-]*\z"))]
    pub path: String,
    #[validate(
        max_length(40),
        one_of(
            "home",
            "building",
            "palette",
            "search",
            "globe",
            "eye",
            "pages",
            "briefcase",
            "cube",
            "folder",
            "photo",
            "star",
            "document",
            "chat",
            "receipt",
            "sparkles",
            "bell",
            "chart",
            "users",
            "puzzle",
            "templates",
            "services",
            "user",
            "user-group",
            "cog",
            "menu",
            "grid"
        )
    )]
    pub icon: Option<String>,
    #[validate(max_length(255))]
    pub group_label: Option<String>,
    pub sort_order: Option<i32>,
    pub is_active: Option<bool>,
}

pub async fn update(Params(id): Params<u64>, Valid(form): Valid<UpdateForm>) -> laravel::Result<Redirect> {
    let mut menu = load_menu(id).await?;

    update!(menu {
        label: &form.label,
        path: &form.path,
        icon: form.icon.clone(),
        group_label: form.group_label.clone(),
        sort_order: form.sort_order.unwrap_or(menu.sort_order),
        is_active: form.is_active.unwrap_or(menu.is_active),
    })
    .await?;

    inertia::flash("success", "Menu berhasil diperbarui.")?;

    Ok(redirect!(index))
}

pub async fn destroy(Params(id): Params<u64>) -> laravel::Result<Redirect> {
    let menu = load_menu(id).await?;
    menu.delete().await?;

    inertia::flash("success", "Menu berhasil dihapus.")?;

    Ok(redirect!(index))
}

#[laravel::input]
#[validate(authenticated)]
pub struct RoleAccessForm {
    #[validate(required, one_of("umkm", "admin", "super_admin"))]
    pub role: String,
    pub can_access: Option<bool>,
}

pub async fn role_access(Params(id): Params<u64>, Valid(form): Valid<RoleAccessForm>) -> laravel::Result<Redirect> {
    let menu = load_menu(id).await?;
    let role = parse_role(&form.role);
    let can_access = form.can_access.unwrap_or(false);

    let existing = RoleMenuAccess::query()
        .filter(RoleMenuAccess::role.eq(role) & RoleMenuAccess::menu_id.eq(menu.id))
        .first()
        .await?;

    match existing {
        Some(mut row) => {
            update!(row { can_access: can_access }).await?;
        }
        None => {
            create!(RoleMenuAccess {
                role,
                menu_id: menu.id,
                can_access,
            })
            .await?;
        }
    }

    inertia::flash("success", "Akses role berhasil diperbarui.")?;

    Ok(Redirect::back())
}

#[laravel::input]
#[validate(authenticated)]
pub struct UserAccessForm {
    #[validate(required, exists(User::id))]
    pub user_id: u64,
    pub can_access: Option<bool>,
    pub clear: Option<bool>,
}

pub async fn user_access(Params(id): Params<u64>, Valid(form): Valid<UserAccessForm>) -> laravel::Result<Redirect> {
    let menu = load_menu(id).await?;

    let existing = UserMenuAccess::query()
        .filter(UserMenuAccess::user_id.eq(form.user_id) & UserMenuAccess::menu_id.eq(menu.id))
        .first()
        .await?;

    if form.clear.unwrap_or(false) {
        if let Some(row) = existing {
            row.delete().await?;
        }
    } else {
        let can_access = form.can_access.unwrap_or(false);
        match existing {
            Some(mut row) => {
                update!(row { can_access: can_access }).await?;
            }
            None => {
                create!(UserMenuAccess {
                    user_id: form.user_id,
                    menu_id: menu.id,
                    can_access,
                })
                .await?;
            }
        }
    }

    inertia::flash("success", "Akses user berhasil diperbarui.")?;

    Ok(Redirect::back())
}

async fn load_menu(id: u64) -> laravel::Result<Menu> {
    Menu::query().filter(Menu::id.eq(id)).first().await?.or_abort(404)
}

fn parse_role(value: &str) -> UserRole {
    match value {
        "admin" => UserRole::Admin,
        "super_admin" => UserRole::SuperAdmin,
        _ => UserRole::Umkm,
    }
}
