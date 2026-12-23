use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("pages", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table
                .foreign_id("website_id")
                .constrained()
                .cascade_on_delete();
            table
                .enumeration(
                    "type",
                    [
                        "home",
                        "about",
                        "services",
                        "products",
                        "portfolio",
                        "gallery",
                        "testimonials",
                        "articles",
                        "contact",
                        "custom",
                    ],
                )
                .default("custom");
            table.string("title");
            table.string("slug");
            table.integer("sort_order").default(0);
            table.boolean("is_active").default(true);
            table.boolean("is_indexable").default(true);
            table.string("meta_title").nullable();
            table.string("meta_description").nullable();
            table.string("og_title").nullable();
            table.string("og_description").nullable();
            table.text("body").nullable();
            table.timestamps();

            table.index("tenant_id");
            table.index("website_id");
            table.index("slug");
            table.index("sort_order");
        })
        .await
}
