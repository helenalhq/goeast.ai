# China Itinerary Check Delivery Pilot

**Goal**: Prove end-to-end write-up and delivery for longer China itineraries without taking live orders or touching Arrival and Hotel.

- [ ] Implement staged trip submission, missing-info/no-quote decisions, evidence requirements, immutable scoped quote, no-charge acceptance, and PDF delivery. No city/leg cutoff or default-off sales switch needed: this pilot will not know how to charge.
- [ ] Run 10 synthetic trip rehearsals, including six with four or more overnight stops, near and far dates, lost sources, a hard connection, missing anchoring input. Full PDF for each eligible trip; verify refusal cases cannot reach acceptance. Check published facts and route assumptions separately from automated contract tests.
- [ ] Test PDFs as a reader, including layout, pagination and source links. Preserve input, outputs, verdicts and separate render timings from manual evidence review time.
- [ ] Only after delivery acceptance, wire a guarded Preview traveler experience and existing sandbox payment/event paths; verify secure order ownership, receipt/payment binding, idempotency and resend/retry. No production release or offer of real payment from this pilot.

Design: use actual reviewer-provided evidence, not a confidence score or synthetic availability. Validate every overnight and submitted fixed item, every move, and dated evidence on the quote; distinguish route-level support from same-date schedules. Plain dates use China local calendar. Some trips may never be quoted: unsafe/unknown mandatory parts must be solved before checkout.

## First runnable acceptance pass

- Local gate tests and loopback HTTP acceptance exercise the same submit, review, quote, no-charge accept and download functions.
- Ten synthetic cases; eight downloadable PDFs (six with four or more distinct overnight cities); two intentionally non-payable outcomes: fixed unsafe Shanghai transfer and missing Shanghai departure details.
- Transport evidence is reviewed and written into each fixture, not fetched or inferred by the workflow. A route reference is not a dated schedule, seat, or price. Check actual operator times after the rail diagram for the travel date is available. No reliance on historical route notes for booking on new dates.
- Local processing measures PDF/validation only. It does not establish research or delivery-time SLA. Server is ephemeral and hard-bound to loopback, accepts no browser Origin, and is not an application endpoint. No collection of customer data, live charge, live mail, or production configuration change.
- Run from a repository checkout with its existing dependencies: `node --test scripts/itinerary-pilot/*.node.mjs`; optional PDF suite: `node scripts/itinerary-pilot/run.mjs /tmp/goeast-itinerary-pdfs`.
- Preview integration before sales: authenticated intake + durable scoped quote/receipt; only sandbox checkout; reject unpaid/late/refunded/replayed order messages; exact order and buyer binding; verified event triggers operator; run the same cases through a clean Preview session and time manual verification. Preserve the two existing paid products.
