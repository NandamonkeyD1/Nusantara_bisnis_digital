use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    if !tx.schema().has_column("activity_logs", "description").await? {
        tx.schema()
            .alter("activity_logs", |table| {
                table.text("description").nullable().after("action");
            })
            .await?;
    }

    tx.schema()
        .alter("activity_logs", |table| {
            table.string("model_type").nullable().change();
            table.big_integer("model_id").unsigned().nullable().change();
        })
        .await
}
