# Preview rehearsal: check actual itinerary inputs before checkout

This is a fail-closed shadow run, not a product launch. Use the existing
Preview database and test account. On the ordinary order detail page,
`Check itinerary sources (Preview)` evaluates the saved, owner-scoped
itinerary; it does not send the hotel or passenger details to the flight API.
No non-fictional Preview order can start or re-open checkout through GoEast.
The existing synthetic payment and delivery rehearsal remains available.

Scope: Shanghai Pudong Terminal 2, exact Marriott SHATR aliases only;
night fallback is the airport's staffed taxi queue, not a shuttle or rail
guarantee. Hotel identity, address and desk hours do not establish a
reservation or after-midnight room hold. Use the terminal signs if the pickup
point moves. Sources were checked Dec 1 UTC and deliberately expire after
Dec 2 China local time (or 24 hours after review). Last known English airport
taxi page still says Door 25; the Chinese airport page gives Door 26 and
24-hour operation. Never silently extend or replace the reviewed snapshot.

- Airport: https://www.shairport.com/pudong/czc/index.html
- Hotel: https://www.marriott.com.cn/hotels/shatr-courtyard-shanghai-international-tourism-and-resorts-zone/overview/

The existing lifetime probe quota is unchanged; the two-day search requires two
reservations to accept an answer, even when the first response looks valid.

Before enabling even non-fictional Creem Test checkout: bind fresh evidence to
the exact stored order/version; atomically compare at checkout and settlement;
deliver a real-input packet using those facts, with a distinct test marker;
probe covered/unsupported itineraries, signed settlement, retries, expiry and
refund handling. Do not store raw flight records or expand production scope.

## Bound settlement candidate

The server stores a canonical digest of the immutable order/version and
the checked evidence in its Preview quote. Test checkout and callbacks
match the same digest; settlement inserts the job atomically. The report
worker uses the evidence stored with that exact job, never a new vendor
lookup or a client payload. The PDF and Chinese address card carry an
explicit test watermark. No sensitive identity is sent to Creem metadata.

The real-input Test gate is off by default. For controlled Preview acceptance
only, run the candidate regression suite, confirm the existing test product
and DB project, apply `evidence-settlement.sql` after the original payment
bridge, worker, and payment poll migrations, then scope
`ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT=yes` to Preview/develop only.
Recheck official hotel and pickup references and obtain current flight
data. Keep the existing run quota and never use a real payment card.
After the test, disable new checkout via the Preview variable. Settlement
and existing downloads can still use saved evidence; do not remove the
additive DB function while any accepted test checkout is pending.
