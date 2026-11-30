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

## Public source feasibility (2026-11-30)

| Source | Verified capability | Fail-closed boundary |
| --- | --- | --- |
| [Shanghai Airport flight board](https://www.shairport.com/flights/) | Visible date controls: yesterday, today, tomorrow. Passenger arrivals can be filtered; time is Beijing time. | The controls are not proof of an actual flight/terminal or a stable service API. Do not use the aviation cargo portal as a passenger feed. No far-future confirmation on this source. |
| [Daxing Airport flight board](https://wechat.bdia.com.cn/flight) | Visible date controls: yesterday, today, tomorrow. The international search asks for origin-city departure date. | The raw public page is a client-rendered shell in the direct fetch. Do not parse stale indexed rows, confuse departure date with arrival date, or assume an east/west exit is a terminal ID. |
| [Shanghai Airport taxi page (Chinese)](https://www.shairport.com/pudong/czc/) | PVG T1 Door 12, T2 Door 26, listed 24h. | An [older English airport page](https://www.shairport.com/enpd/czc/index.html) says T2 Door 25; do not use that as fallback. A published 24h listing does not guarantee actual availability or street access at the hotel. |
| [Beijing municipal Daxing taxi page](https://zdzqgw.beijing.gov.cn/zqfw/bjdxgjjc/bjdxgjjcjb/202410/t20241012_3917955.html) | Terminal level 1 curbside, with Beijing and Hebei queues distinguished. | Page confirms location, not overnight service hours. A 24h information desk is not evidence that the taxi route is operating. |
| [Hyatt Shanghai property list](https://www.hyatt.com/destinations/shanghai) | Park Hyatt Shanghai is 100 Century Avenue; Grand Hyatt Shanghai is 88 Century Avenue. | Do not use fuzzy brand match. Check the exact location, Chinese address and current dialable phone before rendering. A brochure can carry an outdated phone number. |

The first prechecks in `lib/arrival-public-source-checks.mjs` constrain public-board lookups and recognize only the verified transport statements above. They are unconnected to the public product. Passing the date check means **eligible to look up**, not verified, and recognizing a taxi location does not enable checkout. To use a board for customer orders, obtain a permitted repeatable source with exact flight/airport/arrival-local-date/terminal coverage and validate it through representative cases. Without that, offer free guidance or invite the traveler back closer to arrival; do not collect payment for an unsupported trip.

## Five-city research catalog

All eight existing airport codes are now in the offline decision core and fixture runner. That is a software test, not evidence of commercial availability. The versioned `lib/arrival-airport-knowledge.json` catalog stores links, date checked, terminal scope, explicit gaps and a review deadline. The reader returns no expired facts or fallback from another terminal. It cannot mark an order eligible. Do not turn a date on a research note into a live verification timestamp.

| Airport | What is ready to reuse | What still blocks a real order |
| --- | --- | --- |
| PVG / SHA | Terminal taxi locations; PVG published 24h listing; airport passenger board | Date-specific operating flight and actual terminal; payment/late arrival changes; exact hotel |
| PEK / PKX | Terminal-specific taxi location; separate passenger flight boards | Machine-readable current matching flight, exit versus terminal, hours evidence, exact hotel |
| CAN | T2 and T3 rail links and separate T1 move notice; official flight query | Confirm date, terminal, standby route and exact hotel; do not reuse shuttle hours from a transition notice |
| CKG | Distinction between T3B airside and T3A landside; regulated T3 pickup is documented | Current exact landside pickup, operating window and flight source. Temporary station closures are never a routing input |
| TFU / CTU | Distinct airports, official transfer and transit guidance; CTU night route is a research lead | TFU terminal-specific pickup and repeatable flight board, CTU date-specific night operation, exact hotel |

Refresh the research weekly and immediately after credible airport change notices. Only update a record when the source content was checked, do not reset the date on a dead or ambiguous link. Before accepting a test order, require exact fresh flight and hotel evidence and date-specific transport coverage; separately prove payment/timeout, authenticated status refresh, private downloads, and completion email. Do not extend a 30-minute sales promise or roll changes to production while these checks remain open.

## Offline delivery rehearsal
Run `node scripts/prove-arrival-delivery.mjs /tmp/new-arrival-delivery-qa` (a fresh directory). This exercises all eight fictional airport outputs through a persistent PostgreSQL-compatible test store using PGlite. It checks duplicate event handling, read-only owner status, exact PDF/PNG bytes after a store restart and one durable email intent per completed order. The separate test suite exercises expired leases, stale publishers and the 30-minute cutoff. The script sends no email and never calls Creem. The SQL is outside auto-run migrations and has no public grants; no hosted installation or API has been performed. Before hosting, use a dedicated least-privilege Preview role, server-authenticated owner identity, a trusted clock, a worker-triggered expiry sweep with failure recovery, and an email sender with provider idempotency and receipt verification. The flight and hotel adapters and date-specific route verification remain separate requirements.

## Flight evidence: next acceptance distinction
[CAAC's winter schedule announcement](https://www.caac.gov.cn/English/News/202610/t20261026_231939.html) establishes the season only; it does not verify a specific flight, date, time or terminal. [China Southern's public status page](https://www.csair.com/en/online/flight_dynamic_en/) supports lookup by flight number and warns that departure time is local to the origin. [Air China's public status section](https://ru.airchina.com/ES/GB/Home) says it displays only flights departing that day. Treat carrier results as a potential second source, not as an approved bulk feed or proof of future terminal assignments. Record scheduled versus operational evidence separately and never substitute an origin departure date for the China-local arrival date.

## Preview read surface
The separate rehearsal page is `/shanghai-arrival-check/order/automatic?id=<synthetic-order-id>`. It reuses the isolated test sign-in. Refresh is a read, not a trigger, and download is offered only on completed orders. Every response is private/no-store. Server eligibility requires the canonical Preview hostname, Vercel Preview, Creem test mode, the designated Preview DB project, and the existing isolated test buyer. Set ARRIVAL_AUTO_PREVIEW_READ=no to disable it. No write/webhook route is added. The rehearsal SQL gives the existing Preview web role column-limited SELECT and applies row isolation using a transaction-local owner resolved from test authentication. Both Preview SQL scripts must be installed before reading. A separate worker and an inbox test are still required before claiming end-to-end acceptance. The 4,000,000-byte limit leaves headroom under the [Vercel Functions response cap](https://vercel.com/docs/functions/limitations).

The single-job worker control path now expires old jobs, claims a lease, obtains the two artifacts, and rechecks the clock at publish. Lost leases and renderer errors cannot create a ready notice. Offline rehearsal runs that path using fixture artifacts; the production renderer, paid webhook, scheduler and notice sender are not wired to it.

### Existing Preview database installation (2026-11-30)
The queue and column-limited reader policy were installed transactionally on the existing `preview.goeast.ai` Supabase project. A follow-up catalog query confirmed the table exists, row-level filtering is enabled, the Preview web role can select status but cannot write jobs, and no test rows were left. Supabase SQL Editor does not allow impersonating the runtime role; confirm owner and non-owner through the deployed Preview reader after a synthetic job is seeded, rather than granting the editor membership. The regression test applies both checked-in SQL files and exercises those restrictions in PGlite. This does not enable generation or release the paid product.

### Renderer connection checkpoint
- Extract the immutable QA recipe builder so a job worker can resolve a claimed UUID from the allowlisted fictional set. Reject unknown IDs and reviewed recipes before invoking Python.
- Invoke the existing renderer after the job is claimed, in a fresh temp directory. Require an exact matching QA manifest and both artifact hashes, then use the existing fenced publish.
- Rehearse all eight through the real renderer, reopen the store and check expiry plus owner-only exact bytes. This is a local rehearsal; hosted worker credentials, payment input and email remain separate acceptance gates.
