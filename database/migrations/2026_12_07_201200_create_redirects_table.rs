use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("redirects", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table.string("from_path");
            table.string("to_path");
            table.integer("status_code").default(301);
            table.timestamps();

            table.index("tenant_id");
            table.index("from_path");
        })
        .await
}
