// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ArrivalHomeHero from "@/components/ArrivalHomeHero";

vi.mock("@/lib/itinerary-preview/discovery", () => ({
  ITINERARY_SERVICE_PATH: "/china-itinerary-review", ITINERARY_EXAMPLE: "/china-itinerary-review#example",
}));
vi.mock("@/lib/hotel-checkout.mjs", () => ({ HOTEL_PATH: "/china-travel-cards/hotel" }));
vi.mock("@/lib/analytics", () => ({ logEvent: vi.fn() }));
afterEach(cleanup);
it("puts practical free guides and the featured PDF kit before optional reports, retaining old anchors", () => {
  const { container } = render(<ArrivalHomeHero fiveCity hotelOrderingOpen itineraryOrderingOpen />);
  const headings = screen.getAllByRole("heading").map(h => h.textContent);
  expect(headings.indexOf("Free travel guides")).toBeGreaterThan(-1);
  expect(headings.indexOf("China Airport & Rail Backup Kit")).toBeGreaterThan(headings.indexOf("Free travel guides"));
  expect(headings.indexOf("Optional personalized trip reports")).toBeGreaterThan(headings.indexOf("China Airport & Rail Backup Kit"));
  expect(screen.getByRole("link", { name: "Explore the backup kit" }).getAttribute("href")).toBe("/china-airport-rail-backup-kit");
  expect(screen.getByRole("link", { name: "Offline PDF kit · Free sample" }).getAttribute("href")).toBe("/china-airport-rail-backup-kit");
  expect(screen.getByRole("link", { name: /download free sample/i }).getAttribute("href")).toBe("/downloads/china-airport-rail-backup-kit-sample.pdf");
  for (const id of ["arrival-home-guides", "airport-arrival", "arrival-home-offer-title", "hotel-home-offer-title", "home-itinerary-title"]) {
    expect(container.querySelector("#" + id), id).toBeTruthy();
  }
  expect(screen.getByRole("link", { name: "Review my itinerary" }).getAttribute("href")).toBe("/china-itinerary-review");
});
it("retains useful guide/sample links but no live order links in a closed preview", () => {
  render(<ArrivalHomeHero orderingClosed preview />);
  expect(screen.getByRole("link", { name: /download free sample/i })).toBeTruthy();
  for (const name of ["Review my itinerary", "Compare my hotels", /Check my Pudong trip/i]) {
    expect(screen.queryByRole("link", { name })).toBeNull();
  }
  expect(screen.getByRole("link", { name: "See an itinerary example" })).toBeTruthy();
});
