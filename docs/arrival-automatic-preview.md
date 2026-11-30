# China Arrival Check: automatic generation

Scope: no new payment provider, no production payment/config changes, no submissions to Creem. Start with PVG and PKX. Keep the five-city free guides. This is a separate fully automated product candidate, not a relabel of per-order manual review.

## Product behavior and acceptance

1. Collect arrival airport, local date, flight and exact hotel. Backend-owned adapters must corroborate operating flight/date/terminal, exact property with Chinese address and phone, and a plausible route plus verified fallback. Release only with the scope and expiry of each source attached.
2. Missing, stale, contradictory, or out-of-scope evidence means no checkout and a clear reason. No implicit human handoff for a paid automatic product. Start with a small set of verifiable routes and hotels, then expand once coverage and failure rates are measured.
3. Sandbox checkout only after valid precheck. On verified payment, use an idempotent durable job tied to the order and evidence snapshot. Show **Generating**; a refresh only reads the authenticated owner's order. Recheck facts that may have changed before publication.
4. Store both private files and verify their bytes before the atomic **Complete** transition. Then queue one report-ready email: generic subject, signed-in order URL, no itinerary or attachments. Email failure must not hide an already valid download.
5. User-facing target: within **30 minutes after confirmed payment**, not from first visit. Internal target: complete within 15 minutes. Use an explicit timed-out/failed state, no false completion, and a tested no-delivery refund path before charging real buyers. Measure end-to-end with live-source latency and realistic failures before putting the claim on public sales pages.
6. Preview gate: fresh sources, unsupported paths, retries, duplicate payment events, private downloads, and actual internal receipt of the ready email. Submit the actual automated flow to Creem for review before any live payment for this version. A provider's active SKU is not approval.

## Executable slice in this branch

`node scripts/prove-arrival-automation.mjs /tmp/new-arrival-qa-directory` runs the matching/eligibility checks with synthetic fixtures, invokes the existing PDF/Chinese-address renderer automatically for both airports, and verifies airport-specific text and artifact hashes. Evidence is deliberately fictional. The quoted rendering times cover local computation only. The live data adapters, durable worker, order UI and completion email integration are not included in this slice.
