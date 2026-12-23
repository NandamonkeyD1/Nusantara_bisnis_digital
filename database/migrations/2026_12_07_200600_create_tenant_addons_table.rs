use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("tenant_addons", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table
                .foreign_id("addon_id")
                .constrained()
                .restrict_on_delete();
            table.big_integer("invoice_item_id").unsigned().nullable();
            table.integer("period_months").default(0);
            table.timestamp("starts_at");
            table.timestamp("ends_at").nullable();
            table.timestamps();

            table.index("tenant_id");
            table.index("addon_id");
            table.index("ends_at");
        })
        .await
}
