use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum TemplateTier {
    Standard,
    Business,
    Premium,
}

impl TemplateTier {
    pub fn value(self) -> &'static str {
        match self {
            TemplateTier::Standard => "standard",
            TemplateTier::Business => "business",
            TemplateTier::Premium => "premium",
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            TemplateTier::Standard => "Standar",
            TemplateTier::Business => "Business",
            TemplateTier::Premium => "Premium",
        }
    }

    pub fn parse(value: &str) -> Self {
        match value {
            "business" => TemplateTier::Business,
            "premium" => TemplateTier::Premium,
            _ => TemplateTier::Standard,
        }
    }
}

#[model(table = "templates")]
pub struct WebsiteTemplate {
    pub id: u64,
    pub slug: String,
    pub name: String,
    pub description: Option<String>,
    #[default]
    pub tier: TemplateTier,
    #[default]
    pub default_primary_color: String,
    #[default]
    pub default_secondary_color: String,
    #[default]
    pub is_active: bool,
    #[default]
    pub sort_order: i32,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[factory(WebsiteTemplate)]
pub struct WebsiteTemplateFactory;

impl WebsiteTemplateFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<WebsiteTemplate> {
        let name = fake.word();
        create!(WebsiteTemplate {
            slug: crate::services::slug::slugify(&name),
            name,
            tier: TemplateTier::Standard,
            default_primary_color: "#1877F2".to_owned(),
            default_secondary_color: "#0B3D91".to_owned(),
            is_active: true,
        })
    }
}
