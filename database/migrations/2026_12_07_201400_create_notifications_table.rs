use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("notifications", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .nullable()
                .constrained()
                .cascade_on_delete();
            table
                .foreign_id("user_id")
                .nullable()
                .constrained()
                .cascade_on_delete();
            table.string("type");
            table.string("title");
            table.text("body").nullable();
            table.string("link").nullable();
            table.boolean("is_read").default(false);
            table.timestamps();

            table.index("tenant_id");
            table.index("user_id");
            table.index("is_read");
        })
        .await
}
