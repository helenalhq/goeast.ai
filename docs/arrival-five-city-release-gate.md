# Five-city paid launch gate

One release for Shanghai, Beijing, Guangzhou, Chongqing and Chengdu. Selecting an airport, seeing an offline sample or receiving a fictional payment receipt is not live itinerary acceptance. If launch advertises eight airports, these additional airports need their own positive and negative checks; otherwise advertise only the exact airports tested for each city.

| First itinerary per city | Current evidence | What still has to pass |
|---|---|---|
| PVG T2 / Marriott SHATR | Canonical Preview flight/date/terminal and exact property matched; official Door 26 | Same-order Creem Test payment, automatic PDF and card, private download and completion email; refund/access removal |
| PEK T3 / Hilton Beijing Capital Airport | Official T3 B1 taxi queue; no dated feed proof or approved route in verifier | Exact flight/terminal, pickup availability at the test time, source check, and full Preview chain |
| CAN T3 / Crowne Plaza Guangzhou Huadu | Exact IHG property; local transport authority identifies taxi pickup outside arrivals Door 75, separate from ride-hailing Door 72 | Dated flight terminal and trip-time route with truthful fallback, then same Preview chain |
| CKG T3A / ibis Jiangbei Airport Shuanglong Avenue | Municipal T3 taxi operations and airline GTC access; exact international walking/pickup and planned time not yet accepted | Dated flight and accessible pickup instructions at test time, then same Preview chain |
| TFU T1 / Joyhub Air | Airport-group site and hotel confirm the physical GTC hotel link; no hours/availability claim | Dated flight plus usable public route/fallback at test time, then same Preview chain |

Sources checked 2026-12-02; do not use them as a date-specific flight feed or as a guarantee. [PEK taxi](https://www.bcia.com.cn/czc.html); [Guangzhou transport department guidance](https://huacheng.gz-cmc.com/pages/2026/02/12/17033d0356184119858711a192c928c0.html); [Chongqing transport commission](https://www.cq.gov.cn/ywdt/jrcq/202604/t20260421_15624166_app.html); [Chengdu airport group](https://www.cdairport.com/news_detail.aspx?cid=1590&page=22&t=57).

Use the canonical Preview account, existing isolated database and Creem Test only. Use flight-source freshness and correct China-local arrival dates. Record the checkout and matching order status, exact rendered terminal/property/route, PDF/PNG hashes and delivery timing. Exercise bad terminal, cancelled flight, stale source, ambiguous hotel, delayed generation, duplicate event and refund. A nonmatching or unsupported input must never receive a payment link. Record the provider's permission covering the actual automatic product separately from the test receipts; neither product Active nor a general eligibility email is clearance. Do not use live payment while this gate remains open.
