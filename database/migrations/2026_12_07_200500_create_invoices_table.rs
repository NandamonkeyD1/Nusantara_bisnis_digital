use laravel::db::AnyTransaction;

pub async fn migrate(tx: &mut AnyTransaction<'_>) -> laravel::Result<()> {
    tx.schema()
        .create("invoices", |table| {
            table.id();
            table
                .foreign_id("tenant_id")
                .constrained()
                .cascade_on_delete();
            table.string("number").unique();
            table
                .enumeration(
                    "status",
                    [
                        "pending_payment",
                        "waiting_verification",
                        "verified",
                        "rejected",
                        "expired",
                        "refunded",
                    ],
                )
                .default("pending_payment");
            table.big_integer("subtotal").unsigned().default(0);
            table.big_integer("total").unsigned().default(0);
            table.timestamp("due_at").nullable();
            table.string("proof_path").nullable();
            table.timestamp("proof_uploaded_at").nullable();
            table.big_integer("verified_by").unsigned().nullable();
            table.timestamp("verified_at").nullable();
            table.string("rejection_reason").nullable();
            table.string("notes").nullable();
            table.timestamps();

            table.index("tenant_id");
            table.index("status");
            table.index("number");
        })
        .await?;

    tx.schema()
        .create("invoice_items", |table| {
            table.id();
            table
                .foreign_id("invoice_id")
                .constrained()
                .cascade_on_delete();
            table
                .enumeration("kind", ["package", "addon", "service"])
                .default("package");
            table.big_integer("ref_id").unsigned();
            table.string("label");
            table.integer("period_months").default(0);
            table.big_integer("unit_price").unsigned().default(0);
            table.integer("qty").default(1);
            table.big_integer("amount").unsigned().default(0);
            table.timestamps();

            table.index("invoice_id");
        })
        .await
}
