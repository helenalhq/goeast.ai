# GoEast Arrival Check: from Preview rehearsals to an opt-in production candidate

**Outcome:** A previously unseen customer itinerary can be checked, safely declined when evidence is incomplete, or quoted for automatic delivery, without exposing checkout before every technical and merchant gate is met.

**Known at Dec 3, 2026:** Shanghai, Beijing, Guangzhou, Chongqing and Chengdu each passed one genuine Creem Test checkout, automatic PDF and PNG, email inbox delivery, refund and download revocation. Current aggregate develop tests: 633 pass, one skip. These trials prove the chain, not any arbitrary itinerary, fare, airport terminal, hotel, or date. The public free guide remains live on production. Preview uses an isolated DB, QA identity, Test SKU and email, and a date-specific reviewed route set. None of that is a live payment or publication permit.

## 1. A product scope visitors can actually buy

- Offer near-term verified arrivals first, not a blanket five-city/30-day report availability promise. The primary adapter currently asks for operational evidence at most two China-local calendar days ahead; offer tomorrow or the following day only when sources agree. Keep later itineraries on the free guide / check-again path without accepting payment. Do not infer an arrival date from the origin date.
- At checkout, use airport, actual terminal, property branch, China-local time and an explicitly reviewed routing window. Start with one or more reviewed branches per city; never treat a generic chain name as a branch. Unknown source, contradictory/conflicting terminal or status, outside date, unknown exact hotel, stale route, unusable public route/fallback and capacity exhaustion are separate safe holds. A hold must leave payment unavailable and explain the next safe option.
- Five cities share one product and state flow. Test known accepted and withheld cases in each city, and keep free navigation and existing orders unaffected. Don't create five duplicated products or promote an airport that isn't supported out of a particular confirmed terminal.

## 2. Read-only eligibility foundation (no production payment)

- Add `lib/arrival-live-eligibility.mjs` as a pure boundary. Inputs: decoded schema-validated itinerary, operational observation with source and timestamp, versioned branch and route evidence, capacity signal and injected clock. Output: discriminated `hold` or `eligible` with immutable decision snapshot, date/terminal/airport/branch/route and timestamps. No API, payment, database or email side effects.
- Keep preview rehearsals intact. Split reusable stable-ground evidence (source URL, evidence reviewed timestamp, effective date range, TTL, airport + terminal + branch + local exit window, approved alternative or staffed help) from the independent near-term flight match. A merely refreshed copy of yesterday's flight or recency timestamp doesn't renew source evidence.
- For first tests, freeze clock and independently fixture five held/accepted examples. Add different exact-flight itinerary on different dates in the same reviewed airport and an expired route around China midnight. Assert old code fails the new test, implementation passes; include mistaken TFU/CTU, generic ibis, taxi side changed, holiday closures, foreign landing-time conversion, stale facts, provider cancellation and exhausted quota. Use the existing provider adapter tests and no external traffic unless running a scoped non-payment Preview probe.
- Verify the report uses the snapshot and renders the correct CJK glyphs and route steps for each accepted property; the L2 Joyhub walk is not approved just because there is a road transfer to the distinct CTUTA hotel.

## 3. Supply and data reliability before exposing a button

- Maintain small versioned registry with a published-owner review cadence, and verify links/config read-only before advancing. Check a broad enough date/route grid with free capacity and licensed operational sources, not a real checkout per flight. Securely store only needed normalized evidence, not user/traveler private records, for reuse under a short TTL and bind to order after a fresh eligibility check.
- Reserve both same/previous-departure requests atomically or prove one trusted departure date is valid and disambiguated. Use unrelated sign-in/price errors neither as a hold reason nor quota fallback. Check external coverage/plan separately from internal limits. No paid provider unless separately authorized.
- Don't use a seasonal airline schedule to convert a missing dated terminal into a reported one. Recheck after any material airport relocation; retain a fail-closed default and easy downgrade to free guide.

## 4. Real settlement, delivery and merchant controls

- Base any future production change on current main, reviewing relevant diffs, not a develop merge containing QA switches. Require production DB/service role scope, externally verified eligible live SKU matching automated digital delivery, exact owner isolation, payment/refund signatures, idempotency and webhook recovery, customer recipient binding (never send to Preview mailbox), private artifacts and revocation. Keep independent switch-off proof and immutable missing/late payment behavior; display no redundant currency matrix to the user.
- Proof required: all no-pay cases in Preview, stale/unknown hold before checkout, multiple actual valid dates, refund and fallback outcomes, production read-only configuration verification with zero real charges, no regression to legacy downloads, and merchant live approval via its documented review route. No repeated submissions or correspondence. Release the narrow site-only improvements without opening pay if eligible and authorized.
- Opening actual customer payments is a separate gate. Notify user concretely with pass/fail and smallest action needed if access or merchant approval is the only blocker.
