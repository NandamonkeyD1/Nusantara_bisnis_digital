use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("sections", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table
                .foreign_id("page_id")
                .constrained()
                .cascade_on_delete();
            table
                .enumeration(
                    "type",
                    [
                        "hero",
                        "about",
                        "services",
                        "portfolio",
                        "gallery",
                        "testimonials",
                        "articles",
                        "contact",
                        "cta",
                        "text",
                        "stats",
                    ],
                )
                .default("text");
            table.string("title").nullable();
            table.string("subtitle").nullable();
            table.text("body").nullable();
            table.string("image_path").nullable();
            table.integer("sort_order").default(0);
            table.boolean("is_active").default(true);
            table.timestamps();

            table.index("tenant_id");
            table.index("page_id");
            table.index("sort_order");
        })
        .await
}
