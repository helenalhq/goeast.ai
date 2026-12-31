// Public navigation and sign-in copy only. These paths do not grant access.
export const TRIP_SERVICES_HREF = "/pricing#travel-services";
export const CHINA_ARRIVAL_ORDER_PATH = "/shanghai-arrival-check/order";

const signInServices = new Map([
  [CHINA_ARRIVAL_ORDER_PATH, "GoEast Arrival Check"],
  ["/china-travel-cards/hotel", "Hotel Decision Card"],
  ["/china-travel-cards/itinerary", "China Itinerary Review"],
]);

// The caller passes the same validated next path that the auth flow already uses.
export function travelSignInService(next: string) {
  return signInServices.get(next.split(/[?#]/, 1)[0]);
}

const travelSections = [
  "/china-travel-guide",
  "/china-airport-rail-backup-kit",
  "/china-itinerary-review",
  "/china-arrival-guide",
  "/china-arrival-check",
  "/shanghai-arrival-check",
  "/china-travel-cards",
  "/china-culture-map",
  "/relocation-to-china",
  "/pricing",
];

const travelArticleSlugs = new Set([
  "ai-apps-expats-china",
  "alipay-vs-wechat-pay-foreigner",
  "best-time-to-visit-china",
  "best-translation-apps-china-travel",
  "china-esim-foreigner-guide",
  "china-food-delivery-foreigner-guide",
  "china-high-speed-rail-12306-guide",
  "china-hospital-foreigner-guide",
  "china-vpn-travel-guide",
  "didi-english-guide-china",
  "google-maps-in-china-alternatives",
  "top-10-apps-for-china-travel",
  "wechat-pay-foreigner",
]);

export function isTravelNavigation(pathname: string) {
  return pathname === "/" ||
    travelSections.some(path => pathname === path || pathname.startsWith(path + "/")) ||
    (pathname.startsWith("/insights/") && travelArticleSlugs.has(pathname.slice("/insights/".length)));
}
