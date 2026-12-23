use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("websites", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .unique()
                .constrained()
                .cascade_on_delete();
            table
                .foreign_id("template_id")
                .constrained()
                .restrict_on_delete();
            table.boolean("is_published").default(false);
            table.timestamp("published_at").nullable();
            table.string("primary_color").nullable();
            table.string("secondary_color").nullable();
            table.string("font_family").default("Inter");
            table.string("hero_title").nullable();
            table.string("hero_subtitle").nullable();
            table.string("hero_image_path").nullable();
            table.string("hero_cta_label").nullable();
            table.string("hero_cta_url").nullable();
            table.string("banner_text").nullable();
            table.string("meta_title").nullable();
            table.string("meta_description").nullable();
            table.string("og_image_path").nullable();
            table.timestamps();

            table.index("tenant_id");
            table.index("is_published");
        })
        .await
}
