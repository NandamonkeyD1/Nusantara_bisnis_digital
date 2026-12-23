use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("templates", |table| {
            table.id();
            table.string("slug").unique();
            table.string("name");
            table.string("description").nullable();
            table
                .enumeration("tier", ["standard", "business", "premium"])
                .default("standard");
            table.string("default_primary_color").default("#1877F2");
            table.string("default_secondary_color").default("#0B3D91");
            table.boolean("is_active").default(true);
            table.integer("sort_order").default(0);
            table.timestamps();

            table.index("slug");
            table.index("is_active");
        })
        .await
}
