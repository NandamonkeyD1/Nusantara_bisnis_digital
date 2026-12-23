use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("services", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table.string("name");
            table.text("description").nullable();
            table.string("image_path").nullable();
            table.integer("sort_order").default(0);
            table.boolean("is_active").default(true);
            table.timestamps();

            table.index("tenant_id");
            table.index("sort_order");
        })
        .await?;

    tx.schema()
        .create("portfolios", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table.string("name");
            table.text("description").nullable();
            table.string("image_path").nullable();
            table.string("category").nullable();
            table.integer("sort_order").default(0);
            table.boolean("is_active").default(true);
            table.timestamps();

            table.index("tenant_id");
            table.index("sort_order");
        })
        .await?;

    tx.schema()
        .create("galleries", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table.string("image_path");
            table.string("title").nullable();
            table.string("alt_text").nullable();
            table.integer("sort_order").default(0);
            table.timestamps();

            table.index("tenant_id");
            table.index("sort_order");
        })
        .await?;

    tx.schema()
        .create("testimonials", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table.string("name");
            table.text("comment");
            table.tiny_integer("rating").unsigned().default(5);
            table.string("photo_path").nullable();
            table.boolean("is_published").default(true);
            table.integer("sort_order").default(0);
            table.timestamps();

            table.index("tenant_id");
            table.index("sort_order");
        })
        .await?;

    tx.schema()
        .create("articles", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table.string("title");
            table.string("slug");
            table.string("excerpt").nullable();
            table.text("body").nullable();
            table.string("image_path").nullable();
            table.boolean("is_published").default(false);
            table.timestamp("published_at").nullable();
            table.string("meta_title").nullable();
            table.string("meta_description").nullable();
            table.timestamps();

            table.index("tenant_id");
            table.index("slug");
            table.index("is_published");
        })
        .await
}
