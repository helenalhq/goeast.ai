// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import TravelArticleEntry from "@/components/TravelArticleEntry";

const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ logEvent: log }));
afterEach(() => { cleanup(); log.mockClear(); });

it.each([
  ["china-esim-foreigner-guide", "See an airport-to-hotel backup plan", "/china-arrival-check#examples", "arrival", "esim_guide"],
  ["google-maps-in-china-alternatives", "See how we plan an airport transfer", "/china-arrival-check#examples", "arrival", "maps_guide"],
  ["top-10-apps-for-china-travel", "See a side-by-side hotel comparison", "/china-travel-cards/hotel/sample#where-to-stay", "hotel", "apps_guide"],
  ["china-high-speed-rail-12306-guide", "See how we revise a sample China itinerary", "/china-travel-cards/itinerary#example", "itinerary", "rail_guide"],
])("links %s to one free, public worked example and counts the click", (slug, name, path, service, source) => {
  render(<TravelArticleEntry slug={slug} itineraryOpen />);
  const link = screen.getByRole("link", { name });
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(link.getAttribute("href")).toBe(path);
  link.addEventListener("click", e => e.preventDefault());
  fireEvent.click(link);
  expect(log).toHaveBeenCalledExactlyOnceWith("travel_service_link_clicked", { service, source, type: "sample" });
});

it("does not add offers to unrelated articles or link to a closed itinerary example", () => {
  render(<><TravelArticleEntry slug="yin-yang-explained" itineraryOpen /><TravelArticleEntry slug="china-high-speed-rail-12306-guide" /></>);
  expect(screen.queryByRole("link")).toBeNull();
});
