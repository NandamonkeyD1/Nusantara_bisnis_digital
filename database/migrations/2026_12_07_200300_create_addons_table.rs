use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("addons", |table| {
            table.id();
            table.string("slug").unique();
            table.string("name");
            table.string("description").nullable();
            table
                .enumeration("category", ["content", "design", "domain", "seo"])
                .default("content");
            table
                .enumeration("kind", ["quota", "feature", "one_time"])
                .default("quota");
            table.string("quota_key").nullable();
            table.integer("quota_amount").default(0);
            table.string("feature_key").nullable();
            table.json("compatible_package_slugs").nullable();
            table.big_integer("price_monthly").unsigned().nullable();
            table.big_integer("price_yearly").unsigned().nullable();
            table.big_integer("price_one_time").unsigned().nullable();
            table.boolean("is_active").default(true);
            table.boolean("is_sellable").default(true);
            table.integer("sort_order").default(0);
            table.timestamps();

            table.index("slug");
            table.index("category");
            table.index("is_active");
        })
        .await
}
