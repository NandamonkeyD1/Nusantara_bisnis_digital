use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("professional_services", |table| {
            table.id();
            table.string("slug").unique();
            table.string("name");
            table.string("description").nullable();
            table.big_integer("price").unsigned().default(0);
            table.string("price_label").nullable();
            table.boolean("is_active").default(true);
            table.integer("sort_order").default(0);
            table.timestamps();

            table.index("slug");
            table.index("is_active");
        })
        .await?;

    tx.schema()
        .create("service_orders", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table
                .foreign_id("professional_service_id")
                .constrained()
                .restrict_on_delete();
            table
                .foreign_id("invoice_id")
                .nullable()
                .constrained()
                .cascade_on_delete();
            table
                .enumeration(
                    "status",
                    ["pending", "active", "in_progress", "completed", "cancelled"],
                )
                .default("pending");
            table.text("notes").nullable();
            table.timestamps();

            table.index("tenant_id");
            table.index("status");
        })
        .await
}
