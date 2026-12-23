use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("subscriptions", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table
                .foreign_id("package_id")
                .constrained()
                .restrict_on_delete();
            table
                .enumeration(
                    "status",
                    [
                        "trial",
                        "pending_payment",
                        "waiting_verification",
                        "active",
                        "expired",
                        "suspended",
                        "cancelled",
                    ],
                )
                .default("trial");
            table
                .enumeration("source", ["trial", "purchase", "migration", "manual"])
                .default("trial");
            table.integer("period_months").default(0);
            table.big_integer("price_snapshot").unsigned().default(0);
            table.timestamp("starts_at");
            table.timestamp("ends_at");
            table.timestamp("trial_ends_at").nullable();
            table.timestamps();

            table.index("tenant_id");
            table.index("status");
            table.index("ends_at");
        })
        .await
}
