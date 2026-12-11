# GoEast: China Through Its Thinkers

## Product decision
Start from a destination the traveler has already chosen, then show a detail they can see in person. Keep GoEast's existing home and travel purchase hierarchy. Compare a people directory (preserve it as a reading tool), a full geography/route planner (excess work and false precision), and a curated city atlas. Build the city atlas: no projected territory, only five approximately placed destinations and dashed editorial connections, explicitly not directions or transport routes.

## First release
- Desktop: the cover is an editorial introduction. The map occupies the left two thirds of the explorer, while a field-note panel updates on the right. The initial feature is Zhuangzi's fish bridge at the Summer Palace.
- Mobile: well-spaced map pins plus five large city switches, then a readable note and landmark choices. No horizontal scrolling or dragging required. Each city and stop is shareable; the server resolves it even without JS.
- Phase one supports Beijing, Shanghai, Chengdu, Chongqing and Guangzhou. Add four carefully sourced side trips for all eleven profiles; keep Qufu/other specialist stops as follow-up reading, not default detours.
- A short hook, what to look for, useful next step, and separate label for historical account, later reception, thematic context, or collection. Link actual sources and verified on-site spellings; avoid changing hours or promises of exhibitions.
- Single canonical URL, static city summaries in the hub, reverse links from existing individual profiles. Preview should be noindex. No new order or payment handling. One anonymous event each for actual city selection, landmark selection, and practical guide click; no URL PII or external map services.

## Acceptance
All five map pins and the equivalent labeled controls select the same city, switching the stop resets and clears stale URL state, each of the eleven profiles has a valid reverse link, and destination deep links preserve the selected landmark. Desktop and 390px mobile visual QA; also check 320px width, keyboard, contrast, and no accidental overflow. Vercel Preview only; do not change main.


## Traveler edition and release scope
- Put the free atlas beside practical trip planning without taking over the three home product entries. Provide five two-step visit plans and explicit trade-offs in server-rendered text.
- Keep map and city selectors synchronized; preserve incoming query attribution while link sharing includes only the selected city and landmark. Provide a selectable URL when copy fails.
- After delivering useful content, connect airport, hotel and whole-route needs to the three existing public examples. Link to paid products only through their established public product pages. Never create an order or bypass an intake gate here.
- Preview stays noindex, and its example links go to the already-public example pages. The release-approved candidate may fast-forward main after acceptance. Production keeps a single canonical atlas URL in the sitemap.
