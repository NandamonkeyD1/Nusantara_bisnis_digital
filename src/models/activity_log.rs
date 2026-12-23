use laravel::db::Json;
use laravel::model::{BelongsTo, Draft, Faker, Hooks, IntoCreate, create, factory, model};
use laravel::time::Timestamp;

use crate::models::User;

#[model(hooks)]
pub struct ActivityLog {
    pub id: u64,
    pub user_id: Option<u64>,
    pub action: String,
    pub description: Option<String>,
    pub model_type: Option<String>,
    pub model_id: Option<u64>,
    pub changes: Option<Json<serde_json::Value>>,
    pub ip_address: Option<String>,
    pub created_at: Option<Timestamp>,

    #[belongs_to]
    pub user: BelongsTo<Option<User>>,
}

impl Hooks for ActivityLog {
    async fn creating(log: &mut Draft<Self>) -> laravel::Result<()> {
        if log.get(ActivityLog::created_at).is_none() || log.get(ActivityLog::created_at).copied().flatten().is_none() {
            log.set(ActivityLog::created_at, Some(laravel::now().into()));
        }

        let model_type_empty = log
            .get(ActivityLog::model_type)
            .cloned()
            .flatten()
            .map(|value| value.is_empty())
            .unwrap_or(true);
        if model_type_empty {
            log.set(ActivityLog::model_type, Some("system".to_owned()));
        }

        let model_id_empty = log
            .get(ActivityLog::model_id)
            .copied()
            .flatten()
            .map(|value| value == 0)
            .unwrap_or(true);
        if model_id_empty {
            log.set(ActivityLog::model_id, Some(0));
        }

        Ok(())
    }
}

impl ActivityLog {
    pub async fn record(
        user_id: Option<u64>,
        action: &str,
        model_type: &str,
        model_id: u64,
        description: Option<String>,
        ip_address: Option<String>,
    ) -> laravel::Result<Self> {
        create!(ActivityLog {
            user_id,
            action: action.to_owned(),
            description,
            model_type: Some(model_type.to_owned()),
            model_id: Some(model_id),
            ip_address,
        })
        .await
    }
}

#[factory(ActivityLog)]
pub struct ActivityLogFactory;

impl ActivityLogFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<ActivityLog> {
        create!(ActivityLog {
            action: fake.word(),
            model_type: Some("system".to_owned()),
            model_id: Some(0),
            created_at: Some(laravel::now()),
        })
    }
}
