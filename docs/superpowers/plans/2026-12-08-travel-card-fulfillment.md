# GoEast Hotel Decision Card Implementation Plan

**Goal:** Fulfill an individually submitted hotel decision request with a researched, downloadable report.
**Architecture:** Reuse the dedicated GoEast Preview identity and independent database. A buyer submits two named hotel options and a short brief. An operator claims exactly one order and publishes a structured answer backed by recent source checks. A buyer sees only their own order and PDF. Separate preview fulfillment from commercial payment wiring; no synthetic event can turn into a live purchase.
**Tech Stack:** Next.js Route Handlers, Postgres, Supabase Auth, PDF-lib, Vitest/PGlite.

- [ ] Test brief validation, queue transitions, data isolation and PDF before implementation.
- [ ] Add separately scoped preview order storage, operator claim/publication and protected buyer status/download.
- [ ] Test a second hotel brief (not the landing-page sample), using current primary sources.
- [ ] Deploy isolated Preview and verify real web flow. Keep production blocked.
- [ ] Separately connect the dedicated Creem test SKU, verified payment and the Dot's notification/fulfillment path before offering checkout.
