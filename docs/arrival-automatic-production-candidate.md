# GoEast automatic fulfillment: production-base candidate

This branch moves only the production-safe post-settlement path. It is not a production activation. The migration has no enabled offer; no legacy product can be configured in it. Keep the existing order reads, refunds and downloads unchanged.

## Contract

1. The future live quote producer verifies dated flight, terminal, exact hotel and feasible route. Use `buildLiveDeliveryBinding(evidence, registry)` on the server and persist it in `orders.verified.automaticDelivery` at quote time. Use the exact same registry content for rendering. Never accept the evidence or digest from a buyer.
2. An approved distinct product must be selected by the live checkout and payment verifier. Commit the confirmed payment through the existing transaction. When the matching, bound order moves from quoted to paid, SQL enqueues exactly one job in the same transaction.
3. The protected operator action `runAutomaticDelivery` processes one leased job (90-minute landside calculation and versioned hotel and route validated by the pure report boundary). If the evidence is missing, changed, or expires, the worker does not publish. It never queries a vendor during rendering.
4. In the same DB transaction, insert the PDF and PNG, publish the ready status, and enqueue a completion notice. Reuse private buyer downloads. Refunds/disputes take the same payment lock and route state to revoked. A refund during rendering blocks publication, and a subsequent refund revokes downloads.
5. The existing protected notice retry action sends the completion message only to the verified account mailbox. It sends a sign-in link, not the buyer's itinerary or an attachment.

## Release checklist

- Do not run the SQL against production as part of code review. Apply to an authorized isolated acceptance database after the legacy arrival and buyer notice schema. Do not populate the live allowlist during migration.
- The production configuration still selects the legacy product for existing records and receives its callbacks. A distinct approved one-time item, settlement routing for that item, live quote issuer, reviewed registry and authenticated periodic runner are not enabled.
- Before real checkout: verify paid/refund callbacks and retry with the new approved item in a truly isolated test setup, receipt idempotency, status, both downloads, one buyer mailbox delivery, no legacy regressions, and the timeout/operations path. Review font coverage for every hotel allowed by the registry. Do not promise a delivery time or open live intake before those checks pass.
