import { track } from "@vercel/analytics";
import { readTravelEntryContext } from "./travel-geo-measurement";

/** Conversion funnel events (see docs/analytics-funnel.md). Union type keeps
 *  call sites honest — add new events here, never inline strings. */
export type AnalyticsEvent =
  | "iching_cast_completed"
  | "hexagram_study_clicked"
  | "try_iching_clicked"
  | "ziwei_tool_clicked"
  | "oracle_opened_with_hexagram"
  | "oracle_consult_started"
  | "oracle_reading_delivered"
  | "oracle_limit_reached"
  | "ziwei_chart_generated"
  | "ziwei_reading_started"
  | "synastry_analysis_started"
  | "synastry_analysis_completed"
  | "login_page_viewed_with_target"
  | "login_succeeded"
  | "upgrade_clicked"
  | "pricing_example_viewed"
  | "newsletter_subscribed"
  | "consult_entry_viewed"
  | "consult_flow_started"
  | "consult_question_confirmed"
  | "consult_generation_started"
  | "consult_generation_completed"
  | "consult_generation_failed"
  | "consult_next_step_saved"
  | "consult_result_saved"
  | "consult_result_restored"
  | "consult_followup_started"
  | "consult_followup_completed"
  | "consult_followup_failed"
  | "synastry_followup_started"
  | "synastry_followup_completed"
  | "synastry_followup_failed"
  // Funnel-contract events (docs/funnel-contract.md) — unified semantics for
  // P0/P1/P2. Client-side below; payment/delivery are server-recorded.
  | "free_result_viewed"
  | "auth_started"
  | "auth_failed"
  | "offer_viewed"
  | "checkout_started"
  | "arrival_home_offer_clicked"
  | "arrival_order_start_clicked"
  | "arrival_trip_submitted"
  | "backup_kit_sample_clicked"
  | "travel_service_link_clicked"
  | "travel_guide_entry_viewed"
  | "itinerary_service_viewed"
  | "itinerary_request_submitted"
  | "culture_atlas_city_selected"
  | "culture_atlas_stop_selected"
  | "culture_atlas_guide_clicked";

type AnalyticsData = Record<string, string | number | boolean>;

/** localStorage key holding a QA run label (e.g. "3b"). When set, every event
 *  gets a `qa: <label>` property so automated test traffic can be filtered out
 *  of real conversion stats. Set/cleared by acceptance scripts only. */
export const QA_MARKER_KEY = "goeast:qa";

function readQaMarker(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(QA_MARKER_KEY);
  } catch {
    return null;
  }
}

/** Fire a conversion event. Scalars only — emails, questions, birth data and
 *  chart payloads must NEVER be passed here. Failures are swallowed: analytics
 *  must not break the product. Logs a debug line outside production so local
 *  runs leave evidence. */
export function logEvent(name: AnalyticsEvent, data: AnalyticsData = {}): void {
  const clean: AnalyticsData = {};
  for (const [key, value] of Object.entries(data)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      clean[key] = value;
    }
  }
  try {
    const geoEvent = name === "travel_service_link_clicked" || name === "itinerary_request_submitted";
    const data: AnalyticsData = { ...clean, ...(geoEvent ? readTravelEntryContext() : {}) };
    const env = process.env.NEXT_PUBLIC_VERCEL_ENV || process.env.VERCEL_ENV;
    if (env && !("env" in data)) data.env = env; // production | preview | development
    const qa = readQaMarker();
    if (qa && !("qa" in data)) data.qa = qa; // QA test traffic marker
    track(name, data);
    if (process.env.NODE_ENV !== "production") {
      console.debug("[analytics]", name, data);
    }
  } catch {
    // analytics must never break the product
  }
}
