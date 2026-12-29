import type { BeforeSendEvent } from "@vercel/analytics";

const entryGuides = new Set(["translation_guide", "didi_guide", "rail_guide", "itinerary_service"]);
const hints = new Set(["chatgpt_referrer", "chatgpt_tag", "other_external", "direct_or_unknown"]);
const key = "goeast:travel-entry";

/** A coarse referral signal, not proof that ChatGPT recommended GoEast.
 * Never return the actual URL, query, session ID or browser identifier. */
export function classifyTravelChannel(referrer: string, search: string): string {
  const host = (() => { try { return new URL(referrer).hostname.toLowerCase(); } catch { return ""; } })();
  if (["chatgpt.com", "www.chatgpt.com", "chat.openai.com"].includes(host)) return "chatgpt_referrer";
  const tag = new URLSearchParams(search).get("utm_source")?.toLowerCase();
  if (tag === "chatgpt.com" || tag === "chatgpt") return "chatgpt_tag";
  if (host && !["goeast.ai", "www.goeast.ai", "preview.goeast.ai"].includes(host) &&
      !(typeof window !== "undefined" && host === window.location.hostname)) return "other_external";
  return "direct_or_unknown";
}

export function readTravelEntryContext(): Record<string, string> {
  try {
    const data = JSON.parse(window.sessionStorage.getItem(key) || "null");
    if (data && entryGuides.has(data.entry_guide) && hints.has(data.channel_hint)) {
      return { entry_guide: data.entry_guide, channel_hint: data.channel_hint };
    }
  } catch { /* Storage may be unavailable. */ }
  return {};
}

export function recordTravelGuideEntry(source: string, referrer: string, search: string): Record<string, string> {
  if (!entryGuides.has(source)) return {};
  const prior = readTravelEntryContext();
  const hint = classifyTravelChannel(referrer, search);
  const context = { entry_guide: source === "itinerary_service" && (hint === "direct_or_unknown" || hint === prior.channel_hint) ? (prior.entry_guide || source) : source, channel_hint: hint === "direct_or_unknown" ? (prior.channel_hint || hint) : hint };
  try { window.sessionStorage.setItem(key, JSON.stringify(context)); } catch { /* No tracking is required for navigation. */ }
  return context;
}

/** The Vercel component also automatically records page URLs. Public paths
 * are sent without any query/hash; never send private dynamic paths or
 * buyer-specific page views. Existing scalar login/conversion events may
 * still use their stable, parameter-free route, not a buyer URL. */
export function redactAnalyticsEvent(event: BeforeSendEvent): BeforeSendEvent | null {
  try {
    const url = new URL(event.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    if (path.startsWith("/api/") || path.startsWith("/auth/") || path.startsWith("/account/decision-reports/")) return null;
    if (event.type === "pageview" && (path.startsWith("/account") || path === "/login" || path === "/shanghai-arrival-check/order" || path === "/china-travel-cards/hotel" || path.endsWith("/result") || path === "/china-travel-cards/itinerary")) return null;
    url.search = "";
    url.hash = "";
    return { ...event, url: url.toString() };
  } catch { return null; }
}
