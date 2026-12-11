// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ArrivalGuideFeature from "@/components/ArrivalGuideFeature";
import ArrivalGuideHub from "@/app/china-arrival-guide/page";
import HotelSample from "@/app/china-travel-cards/hotel/sample/page";
import ItineraryPage from "@/app/china-travel-cards/itinerary/page";
import TravelServiceChoices from "@/components/TravelServiceChoices";

const flags = vi.hoisted(() => ({ hotel: true, itinerary: true }));
vi.mock("next/headers", () => ({headers: async () => new Headers({host:"www.goeast.ai"})}));
vi.mock("@/lib/hotel-checkout.mjs", async original => ({
  ...await original<typeof import("@/lib/hotel-checkout.mjs")>(), hotelPublicEntryOpen: () => flags.hotel,
}));
vi.mock("@/lib/itinerary-preview/live-runtime", () => ({itineraryLiveContext:() => ({intakeOpen:flags.itinerary}),itineraryLiveBuyer:async()=>null}));
vi.mock("@/lib/itinerary-preview/test-runtime", () => ({itineraryTestAdapter:()=>null}));
vi.mock("@/lib/analytics", () => ({logEvent:vi.fn()}));
afterEach(() => { cleanup(); flags.hotel=true; flags.itinerary=true; });

it("takes airport guide sample readers directly to the free example", () => {
  render(<><ArrivalGuideFeature/><ArrivalGuideHub/></>);
  for (const name of ["See a free report sample", "See a free Shanghai airport-to-hotel report sample"]) {
    expect(screen.getByRole("link",{name}).getAttribute("href")).toBe("/china-arrival-check#examples");
  }
});

it("lets hotel sample readers continue without returning to the top", async () => {
  render(await HotelSample());
  const bottom=within(screen.getByRole("region",{name:"Want to compare your own hotels?"}));
  expect(bottom.getByRole("link",{name:"Compare my hotels"}).getAttribute("href")).toBe("/china-travel-cards/hotel");
  expect(bottom.getByText(/US\$9.90/)).toBeTruthy();
});

it("omits the live hotel offer when the service is closed", async () => {
  flags.hotel=false;
  render(await HotelSample());
  expect(screen.queryByRole("link",{name:"Compare my hotels"})).toBeNull();
});

it("takes an itinerary sample reader straight back to the free submission or sign-in area", async () => {
  const {container}=render(await ItineraryPage({searchParams:Promise.resolve({})}));
  const sample=within(screen.getByRole("region",{name:/A train and a morning flight/}));
  expect(sample.getByRole("link",{name:"Start my free itinerary submission"}).getAttribute("href")).toBe("#start-itinerary-review");
  const start=container.querySelector("#start-itinerary-review");
  expect(start?.querySelector('a[href^="/login?next="]')).toBeTruthy();
});

it("uses one three-service pricing comparison with separate samples", () => {
  render(<TravelServiceChoices source="pricing" available={{arrival:true,hotel:true,itinerary:true}}/>);
  const cards=screen.getAllByRole("article");
  expect(cards).toHaveLength(3);
  expect(within(cards[0]).getByRole("link",{name:"Check arrival coverage"}).getAttribute("href")).toBe("/china-arrival-check");
  expect(cards.map(card=>within(card).getByRole("link",{name:"See a free example"}).getAttribute("href"))).toEqual([
    "/china-arrival-check#examples","/china-travel-cards/hotel/sample","/china-travel-cards/itinerary#example"
  ]);
});

it("keeps preview comparisons useful without presenting them as live orders", () => {
  render(<TravelServiceChoices source="pricing" available={{}} preview/>);
  const cards=screen.getAllByRole("article");
  expect(cards).toHaveLength(3);
  expect(cards.map(card=>within(card).getAllByRole("link").map(a=>a.getAttribute("href")))).toEqual([
    ["/china-arrival-check#examples"],["/china-travel-cards/hotel/sample"],["https://www.goeast.ai/china-travel-cards/itinerary#example"],
  ]);
});
