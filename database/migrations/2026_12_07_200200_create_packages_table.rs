use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("packages", |table| {
            table.id();
            table.string("slug").unique();
            table.string("name");
            table.string("tagline").nullable();
            table.big_integer("price_1m").unsigned().default(0);
            table.big_integer("price_3m").unsigned().default(0);
            table.big_integer("price_6m").unsigned().default(0);
            table.big_integer("price_12m").unsigned().default(0);
            table.integer("max_pages").default(5);
            table.integer("max_services").default(5);
            table.integer("max_portfolios").default(5);
            table.integer("max_galleries").default(10);
            table.integer("max_testimonials").default(0);
            table.integer("max_articles").default(0);
            table.integer("max_sections").default(8);
            table.json("features").nullable();
            table.boolean("is_active").default(true);
            table.integer("sort_order").default(0);
            table.timestamps();

            table.index("slug");
            table.index("is_active");
        })
        .await
}
