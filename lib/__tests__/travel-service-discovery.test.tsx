// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import TravelServiceChoices from "@/components/TravelServiceChoices";
import { travelServiceDiscoveryLines, travelServices } from "@/lib/travel-service-discovery";

const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ logEvent: log }));

afterEach(() => {
  cleanup();
  log.mockClear();
  vi.unstubAllEnvs();
});

it("gives each planning need a clear price and public example, without a checkout link", () => {
  render(<TravelServiceChoices source="travel_guide" available={{ arrival: true, hotel: true, itinerary: true }} />);
  const cards = screen.getAllByRole("article");
  expect(cards).toHaveLength(3);
  travelServices.forEach((service, i) => {
    const card = within(cards[i]);
    expect(card.getByRole("heading", { name: service.title })).toBeTruthy();
    expect(card.getByRole("link", { name: service.primary }).getAttribute("href")).toBe(service.href);
    expect(card.getByRole("link", { name: "See a free example" }).getAttribute("href")).toBe(service.sample);
    expect(card.getByText(service.price + " · one-time")).toBeTruthy();
  });
  expect(screen.queryByRole("link", { name: /payment|checkout/i })).toBeNull();
  const hotel = within(cards[1]).getByRole("link", { name: "See a free example" });
  hotel.addEventListener("click", event => event.preventDefault());
  fireEvent.click(hotel);
  expect(log).toHaveBeenCalledExactlyOnceWith("travel_service_link_clicked", {service:"hotel", source:"travel_guide", type:"sample"});
});

it("shows each available offer once and keeps closed services sample-only", () => {
  render(<TravelServiceChoices source="pricing" available={{ arrival: true, hotel: false, itinerary: false }} />);
  expect(screen.getAllByRole("article")).toHaveLength(2);
  expect(screen.getAllByText("US$12.90 per eligible trip · one-time")).toHaveLength(1);
  expect(screen.queryByRole("link", { name: "Compare my hotels" })).toBeNull();
  expect(within(screen.getByRole("article", {name:"Hotel Decision Card"})).getByRole("link", { name: "See a free example" }).getAttribute("href")).toBe("/china-travel-cards/hotel/sample");
  expect(screen.queryByText("US$9.90 per comparison · one-time")).toBeNull();
});

it("gives assistant-readable entry points and prices without private links or an unavailable itinerary", () => {
  const copy = travelServiceDiscoveryLines({ arrival: true, hotel: true, itinerary: true }).join("\n");
  expect(copy).toContain("US$12.90 per eligible trip");
  expect(copy).toContain("US$9.90 per comparison");
  expect(copy).toContain("US$19.90 per trip");
  expect(copy).not.toMatch(/\?id=|creem\.io|preview\.goeast/);
  const closed = travelServiceDiscoveryLines({ arrival: false, hotel: false, itinerary: false }).join("\n");
  expect(closed).not.toMatch(/Itinerary Review|US\$9.90/);
  expect(closed).toContain("/china-travel-cards/hotel/sample");
});
