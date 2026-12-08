# GoEast Hotel checkout exception plan

**Goal:** A signed production hotel payment with no usable GoEast order is visible and can wake the operator, even after a mail failure. This change does not enable sales.

**Architecture:** Capture only an exact-SKU signed paid signal and a controlled cause, in a separate PostgreSQL outbox keyed by checkout. Existing provider verification still gates fulfillment. Retry private operator mail via a signed-internal scheduled route and deduplicate provider sends. A later valid settlement resolves the warning. A private aggregate exposes unresolved/missing notices without customer data.

- [x] Red: signed confirmed orphan, stale/wrong binding, valid repeat, mail failure + scheduled retry; unrelated or test SKU sends nothing; unsigned request rejected, normal settlement retained.
- [x] Green: add narrow table + grants; wire webhook/runtime, private monitor and Resend retry; no buyer UI or sale flag changes.
- [ ] Verify: use PGlite and provider fixtures, full focused tests, existing baseline comparison, guarded preview build, then test deployed path with checkout still off.
