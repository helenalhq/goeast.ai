// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ARRIVAL_HUB, SHANGHAI_SAMPLE, arrivalCities, cityArrivalPath } from "@/lib/arrival-guides";
import ArrivalHomeHero from "./ArrivalHomeHero";

vi.mock("@/lib/analytics", () => ({ logEvent: vi.fn() }));
afterEach(cleanup);

describe("GoEast home trip choices", () => {
  it("separates the arrival purchase path from the sample-only hotel comparison", () => {
    render(<ArrivalHomeHero fiveCity />);
    const arrival = within(screen.getByRole("region", { name: "How do I get to my hotel?" }));
    expect(arrival.getByText("US$12.90")).toBeTruthy();
    expect(arrival.getByRole("link", { name: "Check my trip coverage" }).getAttribute("href")).toBe(SHANGHAI_SAMPLE);
    expect(arrival.getByRole("link", { name: "See an arrival sample" }).getAttribute("href")).toBe(SHANGHAI_SAMPLE + "#examples");

    const hotel = within(screen.getByRole("region", { name: "Which hotel should I book?" }));
    expect(hotel.getByText("US$9.90")).toBeTruthy();
    expect(hotel.getByText("Sample only for now")).toBeTruthy();
    expect(hotel.getByRole("link", { name: "See a hotel comparison" }).getAttribute("href")).toBe("/china-travel-cards/hotel/sample");
    expect(hotel.getAllByRole("link")).toHaveLength(1);
  });

  it("gives independent access to all five free city guides", () => {
    render(<ArrivalHomeHero fiveCity />);
    const free = within(screen.getByRole("region", { name: "Just looking for airport guides?" }));
    expect(free.getByRole("link", { name: "Browse airport guides" }).getAttribute("href")).toBe(ARRIVAL_HUB);
    for (const city of arrivalCities) {
      expect(free.getByRole("link", { name: city.name }).getAttribute("href")).toBe(cityArrivalPath(city.slug));
    }
  });

  it("does not present an order CTA or price if arrival ordering is closed", () => {
    render(<ArrivalHomeHero fiveCity orderingClosed />);
    const arrival = within(screen.getByRole("region", { name: "How do I get to my hotel?" }));
    expect(arrival.queryByRole("link", { name: "Check my trip coverage" })).toBeNull();
    expect(arrival.queryByText("US$12.90")).toBeNull();
    expect(arrival.getByRole("link", { name: "See an arrival sample" }).getAttribute("href")).toBe(SHANGHAI_SAMPLE + "#examples");
  });
});

it("preserves the production checkout entry and Pudong-only scope when only Pudong is open", () => {
  render(<ArrivalHomeHero />);
  const arrival = within(screen.getByRole("region", { name: "How do I get to my hotel?" }));
  expect(arrival.getByText(/Shanghai Pudong \(PVG\)/)).toBeTruthy();
  expect(arrival.getByRole("link", { name: "Check my Pudong trip" }).getAttribute("href")).toBe("/china-arrival-check");
  expect(arrival.getByRole("link", { name: "See an arrival sample" }).getAttribute("href")).toBe("/china-arrival-check#examples");
});

it("opens the hotel order path when and only when the hotel service is accepting orders", () => {
  render(<ArrivalHomeHero hotelOrderingOpen />);
  const hotel=within(screen.getByRole("region",{name:"Which hotel should I book?"}));
  expect(hotel.getByRole("link",{name:"Compare my hotels"}).getAttribute("href")).toBe("/china-travel-cards/hotel");
  expect(hotel.getByRole("link",{name:"See a hotel comparison"}).getAttribute("href")).toBe("/china-travel-cards/hotel/sample");
  expect(hotel.queryByText("Sample only for now")).toBeNull();
});
