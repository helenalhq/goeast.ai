# China Arrival Check: release decision (December 1, 2026)

**NO-GO for automatic paid production.** Do not promote the Preview build or
rename/reuse the live SKU to bypass review. This is an internal release record.
The earlier five-city release plan described a manually verified workflow; do not
use its live rollout steps for this automatic product.

## Evidence obtained

- A single real-input internal Preview trip: NH967 to PVG T2, exact SHATR branch,
  dated evidence and a staffed taxi fallback. One Creem Test payment, auto PDF
  and Chinese address card, actual test mailbox receipt, then successful Test
  refund and revocation of both file URLs. The owner status now explicitly
  describes the refund. No real charge. The reviewed ground snapshot expires;
  the test does not certify any new PVG trip or all of Shanghai.
- PKX: CAAC and ICAO describe a single passenger terminal. The Preview probe may
  resolve an actually blank vendor terminal to the main passenger building, with
  the airport-topology source identified separately from the flight record.
  Do not override a supplied incompatible value or use the rule at PEK/PVG.
  The topology rule expires December 31 for re-review. This rule does not
  establish gate, curb position, taxi availability, or authority to charge.
- PKX follow-up: the SQ810 December 1 completed flight is corroborated by
  a secondary dated replay; neither the airline nor the airport's live lookup
  yielded a new exact-date operational row in this check. Hilton's own listing
  confirms BJSDXGI, 北京市大兴区苑景西二路2号院1号楼1-9层, +86 10 5084 9999,
  and a shuttle without verified times. Official sources establish the
  first-floor taxi curb and 24-hour international-arrivals service desk, not
  taxi hours or confirmed transfer to the hotel. Exact sources and exclusions
  are in `arrival-content-qa-2026-12-01.md`. Local regressions check that a
  valid terminal-topology fallback, historical row, or taxi location alone
  cannot unlock PKX checkout. No provider quota used for this follow-up.
- Other public QA: exact-date sourced offline examples exist for SHA, PEK and
  CAN but lack the actual online path. CKG, TFU and CTU still have unresolved
  dated flight or destination-specific ground details. See
  `arrival-content-qa-2026-12-01.md`. Airports on a form/free guide are not
  paid coverage.

## Ordered gates and stop conditions

1. **Data:** PKX next, then PEK, CAN, CKG, TFU and opposite airports SHA/CTU.
   Record dated arrival/operating carrier, actual destination airport, terminal,
   exact hotel branch, and confirmed usable onward route in China local time.
   Add source review expiry and negative cases for shared hotel names, overnight
   rollovers, cancellation, conflicts, depleted quota, and closed pickup.
   Separate flight source, terminal topology and ground transport. Use no raw
   flight feed in a paid PDF. FlightByte's Free plan permits display in the
   product, but is quota-bound and has no SLA; do not promise a 30-/60-day
   window on a near-term feed or overstate an ETA as the actual landing.
2. **End to end:** run at least one exact-evidence path per city in Preview
   (Test checkout through real downloadable files and actual test email).
   Other airports must pass their own exact-source checks and traceable Preview
   settlement replay, including empty sources. Non-PVG binding, worker, and
   renderer are separate work items, not turned on by the PKX data check.
   Keep one account, existing Preview DB, and no paid flight-provider spend.
3. **Operations:** verify signed callback replay and missed callback recovery,
   failure/overdue alert and an operator refund/reconciliation path, access
   isolation, and stop-the-sale while accepted orders stay serviceable.
   A refunded order losing access does not prove the system can issue a refund
   automatically. Require observed timings and failure handling before saying
   "within 30 minutes"; a single successful order is not an SLA.
4. **Commercial:** submission through Creem's official review for the genuinely
   automated product, disclosed as personalized digital information, no manual
   customization as fallback, no ticket/hotel/transfer booking. Support's
   manual-service refusal is not approval of the automated version; request the
   review route and required evidence, not a pre-approval. Price, geographic
   availability, privacy, support, refund and statutory rights must match actual
   behavior. Don't open live checkout or increase provider spend before clearance.
5. **Release:** only consider production after 1–4 pass for the paid scope.
   Run a no-charge production smoke check and verify old orders and rollback.
   Keep five-city free guides distinct from paid coverage. Any smaller paid
   launch is a separate scope decision, not a substitute for this five-city gate.

## Primary references

- CAAC single terminal: https://www.caac.gov.cn/English/News/202305/t20230515_219345.html
- ICAO (one passenger terminal, section 3): https://www.icao.int/sites/default/files/APAC/APAC-FPP/FPP%20Training/FPP%20Training%20in%202024/Charting-Coding%20Workshop/Attachment-D-Workshop-Bulletin.pdf
- Beijing curb: https://zdzqgw.beijing.gov.cn/zqfw/bjdxgjjc/bjdxgjjcjb/202410/t20241012_3917955.html
- Beijing Railway Station airport bus: https://english.beijing.gov.cn/latest/news/202608/t20260807_4813112.html
- Hilton: https://www.hilton.com.cn/zh-cn/hotels/bjsdxgi-hilton-garden-inn-beijing-daxing-international-airport
- FlightByte terms: https://flightbyte.dev/terms ; quota: https://flightbyte.dev/pricing
- Creem merchant terms (review and disclosures): https://www.creem.io/terms
