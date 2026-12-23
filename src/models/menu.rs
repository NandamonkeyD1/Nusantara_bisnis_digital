use laravel::model::{BelongsTo, HasMany, model};
use laravel::time::Timestamp;

use crate::models::{User, UserRole};

#[model]
pub struct Menu {
    pub id: u64,
    pub key: String,
    pub label: String,
    pub path: String,
    pub icon: Option<String>,
    pub group_label: Option<String>,
    #[default]
    pub sort_order: i32,
    #[default]
    pub is_active: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_many]
    pub role_access: HasMany<RoleMenuAccess>,
    #[has_many]
    pub user_access: HasMany<UserMenuAccess>,
}

#[model(table = "role_menu_access")]
pub struct RoleMenuAccess {
    pub id: u64,
    pub role: UserRole,
    pub menu_id: u64,
    #[default]
    pub can_access: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub menu: BelongsTo<Menu>,
}

#[model(table = "user_menu_access")]
pub struct UserMenuAccess {
    pub id: u64,
    pub user_id: u64,
    pub menu_id: u64,
    #[default]
    pub can_access: bool,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to]
    pub user: BelongsTo<User>,
    #[belongs_to]
    pub menu: BelongsTo<Menu>,
}
