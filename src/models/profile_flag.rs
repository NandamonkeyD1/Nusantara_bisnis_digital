use laravel::model::{BelongsTo, Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

use crate::models::{UmkmProfile, User};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum FlagType {
    Inappropriate,
    Duplicate,
    Incomplete,
    Quality,
}

impl FlagType {
    pub fn value(self) -> &'static str {
        match self {
            FlagType::Inappropriate => "inappropriate",
            FlagType::Duplicate => "duplicate",
            FlagType::Incomplete => "incomplete",
            FlagType::Quality => "quality",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum FlagStatus {
    Active,
    Resolved,
    Dismissed,
}

impl FlagStatus {
    pub fn value(self) -> &'static str {
        match self {
            FlagStatus::Active => "active",
            FlagStatus::Resolved => "resolved",
            FlagStatus::Dismissed => "dismissed",
        }
    }
}

#[model]
pub struct ProfileFlag {
    pub id: u64,
    pub umkm_profile_id: u64,
    pub admin_user_id: u64,
    pub flag_type: FlagType,
    pub reason: Option<String>,
    #[default]
    pub status: FlagStatus,
    pub resolved_at: Option<Timestamp>,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,

    #[belongs_to(foreign_key = "umkm_profile_id")]
    pub profile: BelongsTo<UmkmProfile>,

    #[belongs_to(foreign_key = "admin_user_id")]
    pub admin: BelongsTo<User>,
}

#[factory(ProfileFlag)]
pub struct ProfileFlagFactory;

impl ProfileFlagFactory {
    fn definition(_fake: &mut Faker) -> impl IntoCreate<ProfileFlag> {
        create!(ProfileFlag {
            profile: UmkmProfile::factory(),
            admin: User::factory().admin(),
            flag_type: FlagType::Incomplete,
            status: FlagStatus::Active,
        })
    }

    pub fn resolved(self) -> Self {
        self.state(|flag, _| flag.status(FlagStatus::Resolved).resolved_at(Some(laravel::now())))
    }

    pub fn dismissed(self) -> Self {
        self.state(|flag, _| flag.status(FlagStatus::Dismissed))
    }
}
