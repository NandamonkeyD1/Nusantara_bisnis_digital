use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("seminars", |table| {
            table.id();
            table.foreign_id("tenant_id").constrained().cascade_on_delete();
            table.string("title");
            table.text("description").nullable();
            table.string("location").nullable();
            table.timestamp("starts_at");
            table.timestamp("ends_at").nullable();
            table.integer("quota");
            table.boolean("is_open").default(true);
            table.timestamps();

            table.index("tenant_id");
        })
        .await
}
