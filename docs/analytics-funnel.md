# Conversion Funnel Events

Minimal funnel instrumentation added in round 2 — no new backend. Client events go
through `lib/analytics.ts` (`logEvent`) which forwards to Vercel Analytics
(`track`) with **scalars only** (emails, questions, birth data, and chart
payloads are structurally impossible to pass), never throws, and prints a
`[analytics]` debug line outside production for local evidence. Payment
confirmation is a **server-side** structured log (Vercel runtime logs), not a
client event — the browser never claims a payment happened.

## Funnel steps → events

| Funnel step | Event | Data | Fired where |
|---|---|---|---|
| Tool: cast a hexagram | `iching_cast_completed` | `{has_changing}` | `IChingDivination.handleCast` (6th cast only) |
| Tool: generate Zi Wei chart | `ziwei_chart_generated` | `{}` | `ZiweiChart.handleGenerate` (success only) |
| Tool: start Zi Wei reading | `ziwei_reading_started` | `{}` | `ZiweiInterpretation.handleInterpret` (post login-gate) |
| Tool: start synastry | `synastry_analysis_started` | `{}` | `ZiweiSynastry.handleAnalyze` (post gate + validation) |
| Enter Oracle with a cast | `oracle_opened_with_hexagram` | `{mode: "cast"\|"study", source_article?}` | `OracleOverlay` mount effect (context restored); `source_article` present only when the visit came from an article CTA (one-time, cleared after read) |
| Hexagram article study CTA click | `hexagram_study_clicked` | `{hexagram, source_article, cta_position}` | `ArticleStudyCTA` on gen-mountain / kun-oppression pages |
| Try I Ching entry click | `try_iching_clicked` | `{source: "pricing"\|"writing-habit-example"}` | `TryIChingLink` on /pricing and /examples/iching-writing-habit |
| Zi Wei tool entry click | `ziwei_tool_clicked` | `{source_article, cta_position}` | `ZiWeiToolCTA` on astrology-related insight articles |
| Consultation starts | `oracle_consult_started` | `{philosopher, with_context}` | `OracleOverlay.consult` (post login-gate) |
| Reading delivered | `oracle_reading_delivered` | `{philosopher}` | `OracleOverlay` SSE `[DONE]` (success only) |
| Quota exhausted | `oracle_limit_reached` | `{subscribed}` | `OracleOverlay` LIMIT_REACHED branch |
| Login page opened with a destination | `login_page_viewed_with_target` | `{}` (no path value) | login page mount when `next ≠ /account` — measures login-page opens with a return destination (NOT success) |
| Login succeeded | `login_succeeded` | `{return_target}` (boolean) | password login success, right before redirect. OAuth success is **not measurable client-side** (lands via server-side `/auth/callback` → target page) — noted gap |
| Upgrade intent | `upgrade_clicked` | `{from: "pricing"\|"oracle"\|"account"\|"example"}` | four upgrade entry points: pricing page, oracle overlay, account page, /examples page |
| Pricing example viewed | `pricing_example_viewed` | `{}` | `app/pricing/example-viewed.tsx` — fires once when the Free-vs-Pro example section enters the viewport (Intersection Observer, 30% threshold). More accurate than mount-based firing. |
| Checkout session created (server) | — `console.log({event:"checkout_created", user_id})` | — | `/api/checkout` after Creem returns a checkout URL (no email logged) |
| Payment confirmed (server) | — `console.log({event:"subscription_activated", subscription_id})` | — | Creem webhook after successful activate |
| Subscription cancelled (server) | — `console.log({event:"subscription_cancelled", subscription_id})` | — | webhook cancel branches |
| Newsletter signup | `newsletter_subscribed` | `{source}` | `EmailCapture` success branch — new subscriptions only; repeat submits (`alreadySubscribed`) do not fire |

## How to read the funnel

- **Client events**: Vercel dashboard → project `go-east` → **Analytics → Events** (custom events appear after the first production deploy with this code; VA collects only in production). Every event auto-carries an `env` attribute (`production` | `preview` | `development`, from `NEXT_PUBLIC_VERCEL_ENV`/`VERCEL_ENV`) so test traffic on preview deployments is distinguishable from production traffic; server payment logs are unaffected.
- **Payment events**: Vercel dashboard → **Logs** (runtime) → filter `subscription_activated` / `subscription_cancelled`. This is the server-authoritative payment record — the checkout success page is never treated as proof.
- Drop-off reading: login funnel = `login_page_viewed_with_target → login_succeeded → (tool events resume)`. `casts → consult_started` (tool-to-oracle conversion), `consult_started → reading_delivered` (AI delivery success), `limit_reached → upgrade_clicked` (paywall conversion). Purchase funnel: `cast → example_viewed/upgrade_clicked → checkout (server logs) → subscription_activated (server) → oracle_reading_delivered (Pro)`.

## Retry / double-count protections

- Consult/upgrade/start events fire inside click handlers guarded by loading state; failures never emit downstream events.
- `oracle_reading_delivered` fires exactly once per successful stream; failed streams emit nothing.
- `iching_cast_completed` fires only on the 6th cast (restored drafts don't re-emit).
- `login_page_viewed_with_target` is ref-guarded to once per mount; `login_succeeded` fires only on successful password login. `newsletter_subscribed` fires only for genuinely new subscriptions.

## Privacy

Only enum-like strings (`philosopher` slug, `mode`, `from`, `source`), booleans, and counts. No emails, questions, birth data, or chart content can reach analytics — the wrapper drops non-scalars (unit-tested in `lib/__tests__/analytics.test.ts`).

## Local evidence (2026-10-22)

`scripts/acceptance/e4-analytics-evidence.mjs` drives a headless browser through
cast → Oracle-with-context → chart-generation against the dev server and prints
the captured `[analytics]` console lines. Captured:

```
[analytics] iching_cast_completed {has_changing: true}
[analytics] oracle_opened_with_hexagram {mode: cast}
[analytics] ziwei_chart_generated {}
```

Notes:
- `oracle_opened_with_hexagram` appears **twice in dev** because React
  StrictMode double-invokes effects in development; production runs it once.
- `oracle_consult_started` / `oracle_reading_delivered` / `oracle_limit_reached`
  require a logged-in session (they fire after the login gate) — live evidence
  pending a test account; wiring is unit-tested and code-reviewed.
- `newsletter_subscribed` requires a real subscribe POST (writes to the
  newsletter table) — not fired in local evidence to avoid production writes.
- Server payment logs are webhook-side; verified by the mocked webhook tests
  (`lib/__tests__/creem-webhook.test.ts`), live evidence pending Creem test mode.

## GEO travel-measurement extension (2026-12-29)

- `travel_guide_entry_viewed`: one client observation per mount of the rail, DiDi or translation guide. Carries only `entry_guide` (three guide labels, plus itinerary_service for direct landing entry) and `channel_hint` (`chatgpt_referrer`, `chatgpt_tag`, `other_external`, `direct_or_unknown`). A query tag can be spoofed and an AI answer may send no referrer; neither label proves recommendation. Counts are events, not unique people.
- `itinerary_service_viewed`: landing-page view; preserves a prior guide entry when navigating internally, otherwise records `itinerary_service` as the fixed entry label. The landing CTA carries source `itinerary_service`.
- Existing `travel_service_link_clicked` retains `service`, `source`, `type`, optionally the same tab's validated guide and channel hint. A sessionStorage slot stores only those two enum values, never raw query/referrer, travel details, personal IDs or persistent cookies. New guide views may replace the guide label. This is coarse, same-tab attribution, not identity matching. It is not expected to survive switching to a different host, browser or device.
- `itinerary_request_submitted` fires only after successful initial submit response with state `submitted`, not failure, status refresh, clarification or payment; metadata: `mode: live|preview` and optional guide context. No payload, quote, identifier, city, date, email or booking data. This is an accepted request event, not a checkout or purchase.
- The Analytics `beforeSend` strips all query strings/hashes and drops private buyer page views/dynamic report URLs. Referrer-Policy is origin-only. Vercel's remaining anonymous default collection is governed by its own privacy configuration. QA marker and environment remain available to distinguish synthetic events.
- Do not use server request counts as visits. Vercel Dashboard → project `go-east` → Analytics → Enable would restore the existing SDK; standard Pro analytics has no fixed add-on requirement but is metered ($0.03 per 1,000 collected events, subject to existing team monthly usage credit), not guaranteed free. No dashboard switch changed. Do not enable until the owner reviews the meter and approves it. Official: https://vercel.com/docs/analytics/quickstart and https://vercel.com/docs/analytics/limits-and-pricing.
- Attribution acceptance uses local/Preview browser with a fictional tagged request and checks SDK payload via a stub or console, never live customer submission. Only count production (QA absent) when Analytics is enabled, and keep qualified request and verified Creem paid order distinct.

## Offline backup kit sample (2026-12-31)

`backup_kit_sample_clicked` records only a fixed source enum (`home`, `travel_guide`, `rail_guide`, `kit_page`) when the visitor clicks the free PDF download. It is not proof of a completed download or sale. No new analytics service or billing setting is enabled; existing Vercel Analytics may be disabled.

## One-week kit promotion (2026-12-31)

With Vercel Web Analytics disabled, daily review uses existing Vercel request logs, not visitors or unique people. Public download links from home, travel_guide, rail_guide, arrival_hub, arrival_city and kit_page request one fixed-source redirect (`/china-airport-rail-backup-kit/sample/<source>`) to the unchanged public PDF. No identity, raw query, device, user-agent, cookie or referrer is recorded by this application; the standard hosting request metadata is unchanged. The allowlisted route emits only `[backup-kit] sample_request <fixed-source>`, no-store/noindex. Counts are raw sample-request observations, can include bots/repeats, and do not prove download/read success. The canonical PDF remains directly reachable; old direct PDF requests and external links won't have source labels. No new database or analytics add-on. One additional ordinary function invocation per tagged PDF request.
 
Daily funnel: (1) homepage/rail/arrival guide raw requests, (2) canonical product-page requests, (3) sample redirect counts by fixed source, plus static sample HTTP responses if available, (4) existing checkout start POST and successful redirect counts, (5) authoritative exact-SKU verified paid/non-refunded Creem orders, (6) successful protected download responses. Report them separately; never join as people or infer a sale from a page view. Take daily snapshots before Vercel retention expires. Distinguish preview/QA and known synthetic requests. The 7-day goal is real evidence, not guaranteed traffic or purchases.

Optional off-site channel links `/china-airport-rail-backup-kit/from/bluesky`, `/from/x`, `/from/partner`, `/from/linkedin` and `/from/reddit` (relative to kit path) redirect to canonical product without query parameters; they count only fixed `[backup-kit] channel_request <channel>` raw requests. One extra ordinary function request; bots/link preview crawlers can count. Never identify or reconstruct a user's journey or assign channel credit to a particular purchase. Only use these links where allowed by channel rules.
