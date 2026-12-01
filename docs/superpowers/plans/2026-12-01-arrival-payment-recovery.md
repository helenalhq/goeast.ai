# Preview missing-payment recovery implementation plan

A Test-only checkout is entered in a private polling queue as part of binding the checkout to the internal QA order. Do not backfill, change the checkout limit, or scan ordinary customer rows. The existing authorized recovery sweep reserves one bounded overdue probe, performs two read-only Test API requests, and shares the signed webhook's transaction lock and single paid transition. Pending/timeouts are retried; verified exceptions go on hold. The original provider transaction timestamp determines the deadline; it is not replaced with the poll time.

- [ ] Prove exact opt-in binding, bounded claim, spacing, expired/no-op cases and DB privileges on PGlite.
- [ ] Share settlement and verify delay, retry, block/refund and replay through real SQL plus mocked provider GETs.
- [ ] Install and activate only in the existing Preview after full tests and parity checks; separately verify a recovery without replaying the already successful order. Do not open live payments.
