# China Itinerary Check production candidate

Base: current production main. Leave existing Arrival and Hotel checkout, hosting, domains and settings untouched. Do not promote develop. Port only the itinerary files. Merchant test SKU, database, operator credentials and notifications stay isolated.

## Shipping gates

1. Approval of the exact live price (proposed USD 19.90 one-time, not the sandbox price authorization). Public offer describes a review of the customer's submitted trip, a quote before collection, revised PDF with sources/alternatives, no tickets/booking or guarantee of future schedules. No artificial city count. Show our support and policy links and exact promised due time before payment.
2. Explicit production host/mode, independent live product and narrowly scoped credentials; existing production project gets a dedicated additive schema/runtime only. Confirm previous Arrival/Hotel service and history before any public change.
3. Pay only after exact owner brief and current reviewed scope are locked. Verify actual provider payment, deduplicate receipts, hold late/mismatched payments. Refund/dispute states in the buyer UI must match provider evidence, not display Ready next to a blocked file. Transient read -> verification pending, not refund.
4. Validate fresh quote work and paid work reach the operator; actual read-only fallback verified independently. Notifications require approved templates/recipient (do not send customer email without authorization). Public intake off until the operator path is standing-ready. Pause new orders without preventing existing confirmed orders from being read, reconciled or delivered.
5. Verify distinct live configuration and standalone merchant settings, plus real sandbox refund/reversal and browser precharge click test. No real charge to test. On open, monitor verified paid orders and any provider exceptions.

Do not characterize a candidate build or simulated reversal as complete production qualification.

## Candidate configuration (not enabled)

- Exact canonical production origin and Vercel production branch main, existing GoEast production project. Apply `supabase/itinerary/install-live-candidate.sql` only after confirming its markers and a newly scoped application role; keep the existing Preview DB unchanged.
- In Vercel production only: `ITINERARY_LIVE_DB_URL`, `ITINERARY_LIVE_OPERATOR_TOKEN`, `ITINERARY_LIVE_CREEM_PRODUCT`, `ITINERARY_LIVE_CREEM_KEY`, `ITINERARY_LIVE_WEBHOOK_SECRET`, `ITINERARY_LIVE_NOTICE_KEY`. Do not copy any Test key, source key from chat, or reuse Arrival/Hotel product or settings. Validated price and exact one-time live product name are pinned. The live webhook handles signed checkout, refund and dispute events; no real purchase required for precharge smoke.
- Leave `ITINERARY_LIVE_OPEN` off until actual operator path and merchant configuration are verified. Once closed, existing valid receipts, operator jobs and downloads must remain available. The buyer has a private list of previous requests after sign-in.
- Use scoped request and paid-order grants to constrain inbox processing to one request and its current work stage; never put tokens in URLs or logs. For backup use operator queue/health, with authenticated exact-order reconciliation when a notification or callback is lost. Record both intake and paid notice delivery proof, not only provider accepted status.
- Production candidate fixture may stub API results but may not claim actual acceptance by Creem, SMTP, or the public domain. Keep production unchanged until the activation decision.
