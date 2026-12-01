# Arrival report acceptance, 2026-12-01 (internal, not a production release decision)

Dec 2 inputs below are public examples, not customer orders. ANA passenger status was checked for the specified departure date. Its table has separate departure and arrival columns. The arrival terminal was empty in the dated table, so terminals are separately supported by ANA's airport guides for its own flights, not inferred from the departure column. The estimates cannot guarantee actual landing or terminal. All gates require fresh evidence per exact trip. Do not put public/real itineraries through the fictional paid-test lane.

| Airport | Verified evidence and QA result | Remaining limitation |
|---|---|---|
| PVG | ANA NH967 leaves Haneda Dec 1 22:40 and estimated Dec 2 01:15 local; ANA ordinarily uses T2; the airport lists Door 26 and 24h service; exact Pudong Hilton branch. Rendered three-page PDF + address card. | Do not promise vehicle, fare or live gate; no automated evidence adapter wired. |
| SHA | ANA NH969 estimated Dec 2 12:25; airline T1 guide and airport T1 Door 1 agree. Same exact hotel deliberately exercises cross-city direction. Rendered PDF + card. | Daytime example, not verified overnight service; no automated adapter. |
| PEK | ANA NH961 estimated Dec 2 12:15; ANA guide T3E, airport landside T3 B1 taxi; exact Beijing Central JW Marriott verified in English and Chinese. Rendered PDF + card. | Taxi queue status not observed; no automated adapter. |
| CAN | ANA NH923 estimated Dec 2 13:50; ANA guide lists T3 and Hilton lists its direct T3 corridor. Exact airport Hilton name, Simplified Chinese address and phone. Rendered PDF + card. | The signed corridor is not confirmed accessible at every time. The renderer can illustrate it; the current automatic decision model only supports taxi/rail, so this is not a live walking-route acceptance. |
| PKX | Airport-bound information and the city-bound curbside taxi approach are documented; SIA lists SQ810 and Air China lists CA750 as candidate arrivals. | No exact dated airline result with independently validated ground plan for this case. No live report. |
| CKG | Airline publishes SQ818 but its EN and CN pages disagree in winter about daytime versus next-day arrival; the exact-date status lookup did not complete. Municipal sources distinguish T3B satellite from T3A landside. | Do not pick one published time or map a satellite gate to street pickup; needs exact dated result and ground instructions. No live report. |
| TFU | SIA winter timetable lists SQ846 from Singapore and the airport documents the ground transportation centre. | No exact-date verify plus terminal, hotel and usable final leg. No live report. |
| CTU | EVA's July official notice confirms its Chengdu flights switched to Shuangliu T1; airport operator distinguishes Line 10 and the T2 East station. | No exact-date airline status and terminal-level onward evidence for this report. No live report. |

Reproduce: `node scripts/prove-arrival-automation.mjs <new-dir>` checks eight entirely fictional airports; `python scripts/prove-arrival-sourced-content.py <new-dir>` renders and asserts four source-grounded QA examples. QA PDFs and standalone cards are clearly labeled; neither script issues a payment, sends email or contacts the hosted order service. The hosted Preview worker remains the payment rehearsal renderer, not the actual content renderer. No real customer data, reservation lookup, airport party contact or live payment was used.

Sources not embedded in the four reports: Singapore Airlines [CN winter schedule](https://www.singaporeair.com/zh_CN/cn/plan-travel/local-promotions/cn-exCN/) and [EN winter schedule](https://www.singaporeair.com/en_UK/sg/plan-travel/local-promotions/sg-china/); [EVA Shuangliu switch](https://www.evaair.com/it-it/about-eva-air/news/travel-news/2026-07-20-ctu-news.html); [Beijing Daxing curbside](https://zdzqgw.beijing.gov.cn/zqfw/bjdxgjjc/bjdxgjjcjb/202410/t20241012_3917955.html); [Beijing city announcement of CA750](https://www.beijing.gov.cn/ywdt/gqrd/202606/t20260616_4702073.html); [Chongqing satellite terminal](https://www.cq.gov.cn/zwgk/zfxxgkzl/fdzdgknr/zdxm/dtxx/202504/t20250409_14506467.html); [Chengdu operator two-airport guide](https://www.cdairport.com/news_detail.aspx?cid=2507&page=3&t=60); [Shuangliu metro](https://www.cdairport.com/traffic3.aspx?t=36).

Launch: internal evidence review/hold, no five-city automatic paid launch claim. If turning these QA samples into online support, require exact arrival date, origin/departure date context on cross-midnight flights, airport and destination terminal in the confirmed itinerary, exact hotel branch, applicability at actual expected exit time and a usable fallback. Fail closed before payment if the new flow cannot verify the exact itinerary. Maintain separate payment and operator approval.

## Afternoon follow-up: four remaining airports (2026-12-01 Beijing)

These are operational research leads or negative cases, not saleable reports. Rechecking a web page today does not revalidate an old announcement or provide the time, terminal or status of a specific arrival.

| Airport | Verified improvement | Checkout remains held because |
|---|---|---|
| PKX | [Beijing's August update](https://english.beijing.gov.cn/latest/news/202608/t20260807_4813112.html) lists Beijing Railway Station Line around the clock; departures are dynamically adjusted. [Beijing's CA750 announcement](https://english.beijing.gov.cn/latest/news/202606/t20260618_4706548.html) establishes Milan–Daxing route identity only. | No exact dated operational CA750 row. Do not promise a bus departure, free voucher, or onward ride to the hotel. |
| CKG | [SIA Chinese](https://www.singaporeair.com/zh_CN/cn/plan-travel/local-promotions/cn-exCN/) lists winter SQ818 as 20:20–01:15 next day; [SIA English](https://www.singaporeair.com/en_UK/sg/plan-travel/local-promotions/sg-china/) lists 08:15–13:15 for the overlapping season. [Chongqing's K01 announcement](https://cq.gov.cn/ywdt/bmts/202606/t20260618_15764689.html) confirms the city destination and dynamic last departure. | Hold the conflicting flight, do not choose an arrival time from one language or infer K01 availability on a given night. |
| TFU | SIA Chinese and English pages agree SQ846 is SIN–TFU, 02:10–06:55, not Tuesdays; this is a dated season rule, not a specific flight result. [Sichuan Airlines' winter timetable](https://flights.sichuanair.com/flight-schedule/1.html) explicitly excludes subsequent changes and cancellations; [its separate operational form](https://flights.sichuanair.com/3uair/ibe/common/queryFlightStatus.do) exposes planned and actual values, terminal and status, but access to a repeatable dated feed has not been verified. | Do not use the timetable alone to confirm a journey or a departure/arrival terminal. |
| CTU | [Airport operator current surface](https://www.cdairport.com/traffic3.aspx?t=32) lists Night 1 from both terminals to Chunxi Road, 21:00–04:30; at T1 follow the listing for arrivals exit 6 south, at T2 use the listing for exit 15 platform 4. | Route listing is not a dated departure or hotel last leg. EVA terminal notice is not an exact operating flight result, and the pickup cannot substitute for TFU. |

Local rule: only explicit date-specific scheduled/estimated evidence can satisfy the flight check. The prior rule incorrectly let a fresh-looking seasonal record, cancellation, diversion, or unknown status pass with an otherwise valid terminal and time. No customer-facing route is enabled by this fix. An actual adapter must return the operating flight and destination arrival row for the correct China-local date and include explicit status; evidence for the exact hotel and the service at the predicted exit time remains mandatory.

### Repeatable flight status source: engineering shortlist (December 1 UTC)

- [VariFlight partner flight status](https://dataworks.variflight.com/about-us/download-zone/flight-status-query-api-docs/):
  date-specific status and terminal data are documented, with partner credentials
  and an IP allowlist. Its aviation MCP is a separate product and not a drop-in
  replacement until actual field coverage is tested. No signup, query or spend.
- [VariFlight AI terms, sections 4 and 6](https://ai.variflight.com/terms) separate
  use/display within a product from resale or redistribution. Do not assume
  permission to include data in downloadable paid reports; clarify this specific
  use and retention before production. Airport or airline timetable alone is
  still not a dated operating status.
- Candidate benchmark: per airport, two upcoming confirmed dates, one codeshare
  and one historical irregular case where available, including overnight origins
  and late transport. Score exact local arrival date, operating carrier, IATA,
  terminal, status and freshness independently. Unknown/conflicting statuses or
  terminal must decline paid automation instead of filling from the timetable.

## PKX evidence packet: Dec 1 UTC, internal and not valid for checkout

| Claim | Observation and source | Evidence limit |
|---|---|---|
| Date and physical flight | [Singapore Airlines winter schedule](https://www.singaporeair.com/zh_CN/cn/plan-travel/local-promotions/cn-exCN/) lists SQ810 SIN → PKX at 00:30 → 06:35. [Dec 1 playback from Flightradar24](https://www.flightradar24.com/data/playback/42ca46cd) corroborates the completed Dec 1 leg and labels landing 06:27 local. [FlightStats board](https://www.flightstats.com/v2/flight-tracker/SQ/810) showed 06:34 actual arrival when checked for Dec 1; the link rolls forward. | Different event labels/times, not an established exit time. The dated row is secondary historical evidence, not a provider observation for a fresh booking. Neither the [airport's dated lookup](https://wechat.bdia.com.cn/flight) nor [SIA flight status](https://www.singaporeair.com/flight-status) yielded a verified exact dated row in this check. |
| Arrival building only | [CAAC announcement](https://www.caac.gov.cn/English/News/202305/t20230515_219345.html) and [ICAO workshop bulletin §3](https://www.icao.int/sites/default/files/APAC/APAC-FPP/FPP%20Training/FPP%20Training%20in%202024/Charting-Coding%20Workshop/Attachment-D-Workshop-Bulletin.pdf) document one passenger terminal. Airport topology can fill a genuinely blank terminal for a verified PKX leg, through Dec 31 subject to re-review. | SIN Terminal 3 is departure, not the PKX arrival building. The topology establishes neither gate nor curb, and does not rescue missing or stale flight evidence. |
| Exact hotel | [Hilton China](https://www.hilton.com.cn/zh-cn/hotels/bjsdxgi-hilton-garden-inn-beijing-daxing-international-airport): 北京大兴国际机场希尔顿花园酒店, 北京市大兴区苑景西二路2号院1号楼1-9层, +86 10 5084 9999. [Hilton English property amenities](https://www.hilton.com/en/hotels/bjsdxgi-hilton-garden-inn-beijing-daxing-international-airport/hotel-info/) lists a complimentary PKX shuttle and 15:00 check-in. | No verified pickup instructions, operating hours, booking hold, or early check-in. Do not conflate with Hilton's other Daxing properties. |
| Taxi and no-app assistance | [Station-area authority](https://zdzqgw.beijing.gov.cn/zqfw/bjdxgjjc/bjdxgjjcjb/202410/t20241012_3917955.html) confirms terminal level 1, east/west Beijing-bound queues, central Hebei queue. [2026 summer guide](https://xinwen.bjd.com.cn/content/s6a695acfd5de3eb73510a08f.html) places the curb outside Doors 18–20. [Beijing's airport service update](https://www.beijing.gov.cn/ywdt/gqrd/202509/t20250925_4210432.html) describes a 24-hour Beijing Service desk at international arrivals for ground-transport help. | Desk hours do not prove curb staffing, a taxi taking this short trip, fare or availability. No vehicle was booked. The [24h airport bus](https://english.beijing.gov.cn/latest/news/202608/t20260807_4813112.html) goes to Beijing Railway Station, not this airport hotel. [Ride-hailing](https://www.beijing.gov.cn/fuwu/bmfw/sy/jrts/202609/t20260915_4864752.html) is separate, requires a ride order and does not prove curb-side taxi service. |

Result: leave PKX paid orders on hold. A local fixture exercises a correctly
dated near-midnight-UTC response with blank arrival terminal, a missing ground
time window, and rejection of both a historical arrival and an otherwise
plausible PKX checkout. The public replay was not used as a live provider
response. Next positive check needs a fresh flight on the exact range the
provider serves, and documented taxi service for the estimated post-customs
window or a usable hotel shuttle with known terms for that window.
