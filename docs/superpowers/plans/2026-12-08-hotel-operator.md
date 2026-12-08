# Hotel Decision Card Operator Implementation Plan

**Goal:** Process an already paid Preview hotel report through an authenticated application interface instead of entering the database dashboard.

**Architecture:** Reuse the existing Preview operator bearer credential and order API. The only work verbs are exact-ID status, claim and publish. Each verb requires a verified payment row; publishing reuses the existing report gate. A small command-line client uses only the canonical Preview endpoint and never prints credentials.

**Non-goals:** Production rollout, live checkout, credential rotation, automatic drafting, customer email, broad queue exports, or changes to the Arrival product.

- [ ] Pin missing/blocked payment, exact-ID lookup, duplicate claim, bad report, already-ready, and buyer PDF output in an integration test.
- [ ] Apply the paid-only SQL gate to the operator path and add exact-ID status.
- [ ] Add and exercise the operator client, with fixed origin, no redirects, no token in CLI arguments, and no order writes on ambiguous inputs or after a timeout.
- [ ] Run all regressions and deploy only to the existing Preview branch if available. Check real access separately from local integration evidence.
