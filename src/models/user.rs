use laravel::auth::{Authenticatable, MustVerifyEmail, RememberToken};
use laravel::hash::PasswordHash;
use laravel::mail::Address;
use laravel::model::{Faker, HasOne, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{Tenant, UmkmProfile};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum UserRole {
    Umkm,
    Admin,
    SuperAdmin,
}

impl UserRole {
    pub fn value(self) -> &'static str {
        match self {
            UserRole::Umkm => "umkm",
            UserRole::Admin => "admin",
            UserRole::SuperAdmin => "super_admin",
        }
    }
}

#[model]
#[derive(Authenticatable, MustVerifyEmail)]
pub struct User {
    pub id: u64,
    pub name: String,
    pub email: String,
    pub phone: Option<String>,
    pub suspended_at: Option<Timestamp>,
    pub suspension_note: Option<String>,
    pub email_verified_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: PasswordHash,
    #[default]
    pub role: UserRole,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[has_one]
    pub umkm_profile: HasOne<Option<UmkmProfile>>,

    #[has_one(foreign_key = "owner_user_id")]
    pub tenant: HasOne<Option<Tenant>>,
}

impl User {
    pub fn is_umkm(&self) -> bool {
        self.role == UserRole::Umkm
    }

    /// BND role mapping: the legacy `umkm` role is the tenant Admin.
    pub fn is_tenant_admin(&self) -> bool {
        self.role == UserRole::Umkm
    }

    pub fn is_suspended(&self) -> bool {
        self.suspended_at.is_some()
    }

    pub fn is_admin(&self) -> bool {
        self.role == UserRole::Admin
    }

    pub fn is_super_admin(&self) -> bool {
        self.role == UserRole::SuperAdmin
    }

    pub fn home_path(&self) -> &'static str {
        match self.role {
            UserRole::SuperAdmin => "/superadmin/dashboard",
            UserRole::Admin => "/",
            UserRole::Umkm => "/app/dashboard",
        }
    }
}

impl From<&User> for Address {
    fn from(user: &User) -> Self {
        Address::new(&user.email).with_name(&user.name)
    }
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            name: fake.name(),
            email: fake.unique().email(),
            email_verified_at: laravel::now(),
            password: "password",
            role: UserRole::Umkm,
        })
    }

    pub fn unverified(self) -> Self {
        self.state(|user, _| user.email_verified_at(None::<Timestamp>))
    }

    pub fn admin(self) -> Self {
        self.state(|user, _| user.role(UserRole::Admin))
    }

    pub fn tenant_admin(self) -> Self {
        self.state(|user, _| user.role(UserRole::Umkm))
    }

    pub fn super_admin(self) -> Self {
        self.state(|user, _| user.role(UserRole::SuperAdmin))
    }
}
