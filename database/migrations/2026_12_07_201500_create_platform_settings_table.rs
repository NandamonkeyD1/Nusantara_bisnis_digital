use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("platform_settings", |table| {
            table.id();
            table.string("key").unique();
            table.text("value").nullable();
            table.timestamps();

            table.index("key");
        })
        .await
}
