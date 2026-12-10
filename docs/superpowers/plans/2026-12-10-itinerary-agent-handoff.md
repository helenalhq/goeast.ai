# Itinerary Agent Handoff Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans and run each gate before moving to the next one.

**Goal:** Prove a new Preview-only Creem test payment can wake Emma to make a report, with no completed report before payment.

**Architecture:** A scoped quote fixes the brief, covered work, price and deadline without a draft. Confirmed Test receipts persist the exact pending job. For the new quote type, the worker sends a private paid-order notification instead of rendering material. A signed, expiring, single-order grant authorizes only that order's read, claim, evidence-backed publish, or handoff to review. GoEast keeps payment and ownership checks and renders the buyer's PDF. Historic reviewed-draft fixtures remain reproducible and do not trigger notices.

- [ ] Prove the new path fails on the current app using an undrafted offer; exercise signed callback, unpaid no notice/PDF, idempotent notice, wrong-order/expired grant rejection, claim, missing evidence, and buyer/outsider download.
- [ ] Add new quote kind and paid-order dispatch/grant; persist queue even if notice fails. Use approved internal destination only, with deterministic mail idempotency and no buyer details.
- [ ] Run node tests, app suite and lint. Freeze exact candidate; deploy only after matching Preview config, with main/other products unchanged. Do not send the internal QA notice until its draft has been approved.
- [ ] Arm the Gmail event before the one fictional buyer payment; verify the event actually wakes Emma and that it uses the exact order. Research fresh official sources then publish only through that grant. Verify buyer PDF and callback replay; do not infer real-pay readiness from the fixture.
