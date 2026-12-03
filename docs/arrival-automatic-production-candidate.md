# GoEast automatic fulfillment: production-base candidate

This branch moves only the production-safe post-settlement path. It is not a production activation. The migration has no enabled offer; no legacy product can be configured in it. Keep the existing order reads, refunds and downloads unchanged.

## Contract

1. The internal issuer verifies dated flight, terminal, exact hotel and feasible route from server dependencies, then binds evidence to the registry and saves a buyer-scoped quote with a short expiry. The issuer and quote store never create a checkout. The buyer route is gated by the existing live intake setting, live notices and flight-source configuration, a current registry covering all five cities, an approved distinct product, enough lookup quota, and a recent worker run for the exact registry.
2. The payment verifier routes the new offer only when the signed event, saved order, independent checkout and provider transaction all match the approved distinct product. Legacy offer and refund routing are retained. The internal checkout adapter takes a one-shot reservation before requesting the matching merchant session, then verifies and saves the merchant URL. The buyer route invokes it only while the release gate is open. A previously verified, still-valid quote can reach checkout without consuming more flight quota if the remaining non-quota gates are healthy. An independently confirmed late payment records the exact transaction as held, publishes nothing, and remains refundable through the shared refund path. When the matching, bound order moves from quoted to paid, SQL enqueues exactly one job in the same transaction.
3. The protected operator action `runAutomaticDelivery` processes one leased job (90-minute landside calculation and versioned hotel and route validated by the pure report boundary). If the evidence is missing, changed, or expires, the worker does not publish. It never queries a vendor during rendering. The authenticated run also moves overdue paid jobs to the support queue (without losing the transaction reference), even if the source registry is unavailable. It never silently marks an overdue report complete.
4. In the same DB transaction, insert the PDF and PNG, publish the ready status, and enqueue a completion notice. Reuse private buyer downloads. Refunds/disputes take the same payment lock and route state to revoked. A refund during rendering blocks publication, and a subsequent refund revokes downloads.
5. The existing protected notice retry action sends the completion message only to the verified account mailbox. It sends a sign-in link, not the buyer's itinerary or an attachment.

## Release checklist

- Do not run the SQL against production as part of code review. Apply to an authorized isolated acceptance database after the legacy arrival and buyer notice schema. Do not populate the live allowlist during migration.
- The candidate flight adapter is inert unless a production-only key and server-side atomic reserve are supplied. It verifies actual dated records and explicit terminals for arrivals tomorrow or the following day only. No fallback to published timetable estimates or demo records. Its SQL budget starts empty and does not reset itself or switch to paid calls. Configure only the independently verified allowance before the public quote route is enabled.
- The production configuration still selects the legacy product for existing records and receives its callbacks. A distinct approved one-time item, production flight adapter, approved reviewed registry, and authenticated periodic runner are not enabled. The candidate buyer handlers remain closed under current configuration.
- Before real checkout, establish a hosted checkout expiry or a tested late-payment resolution and refund process. The quote cutoff on GoEast does not by itself expire a payment link already open in Creem.
- Before real checkout: verify paid/refund callbacks and retry with the new approved item in a truly isolated test setup, receipt idempotency, status, both downloads, one buyer mailbox delivery, no legacy regressions, and the timeout/operations path. Review font coverage for every hotel allowed by the registry. Do not promise a delivery time or open live intake before those checks pass.


## Background executor

Use `GET /api/internal/arrival-fulfillment` on the canonical production host with the scheduler's bearer secret. A run may process up to three render jobs and retry up to five buyer-ready notifications. Only a healthy scheduled invocation refreshes the intake heartbeat; the manual operator action does not. Notices and PDF generation retry independently, so an email error never regenerates a ready report.

The release candidate does not register a schedule. Confirm the existing Vercel plan supports sub-three-minute invocation before configuring it; do not purchase or upgrade to run this test. Use a one-minute schedule on a supported scheduler, then verify successive real invocations and a controlled test mailbox before enabling intake. Cron only handles already-verified paid orders: no checkout creation, provider settlement reads, product changes, or refunds from this endpoint.
