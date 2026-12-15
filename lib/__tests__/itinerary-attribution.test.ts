import { describe, expect, it } from "vitest";
import { itineraryQueryRedirect } from "../itinerary-preview/public-query";

const route = "/china-travel-cards/itinerary";
const id = "12345678-1234-1234-1234-123456789abc";
describe("itinerary query normalization", () => {
  it("keeps published campaign links without redirecting", () => {
    expect(itineraryQueryRedirect(route, {
      utm_source: "bluesky", utm_medium: "organic_social",
      utm_campaign: "route_check", utm_content: "four_city",
    }, "")).toBeNull();
  });
  it("strips unrelated fields while retaining only valid campaign keys", () => {
    expect(itineraryQueryRedirect(route, {
      utm_source: "bluesky", email: "test@example.test", utm_medium: ["a", "b"],
      utm_campaign: "x".repeat(81), utm_term: "two words",
    }, "")).toBe(route + "?utm_source=bluesky&utm_term=two+words");
  });
  it("never propagates campaign parameters to an order detail", () => {
    expect(itineraryQueryRedirect(route, { id, utm_source: "bluesky" }, id)).toBe(route + "?id=" + id);
    expect(itineraryQueryRedirect(route, { id }, id)).toBeNull();
    expect(itineraryQueryRedirect(route, { id: "invalid", utm_source: "bluesky" }, "")).toBe(route);
  });
});
