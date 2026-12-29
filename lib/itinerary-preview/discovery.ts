import { itineraryLiveContext } from "./live-runtime";
import { itineraryLiveOrigin } from "./live-settings.mjs";

export const ITINERARY_PATH = "/china-travel-cards/itinerary";
export const ITINERARY_SERVICE_PATH = "/china-itinerary-review";
export const ITINERARY_EXAMPLE = ITINERARY_SERVICE_PATH + "#example";

export function itineraryDiscoveryOpen() {
  return process.env.VERCEL_ENV === "production" && Boolean(itineraryLiveContext(itineraryLiveOrigin)?.intakeOpen);
}
