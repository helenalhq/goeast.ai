// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import HomePage from "@/app/page";

const runtime = vi.hoisted(() => ({
  host: "www.goeast.ai", arrival: true, hotel: true, itinerary: true, log: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: runtime.host }) }));
vi.mock("@/lib/arrival-orders-runtime", () => ({
  arrivalFiveCityVisible: () => true, arrivalPublicOrderingOpen: async () => runtime.arrival,
}));
vi.mock("@/lib/hotel-checkout.mjs", async (original) => ({
  ...await original<typeof import("@/lib/hotel-checkout.mjs")>(),
  hotelPublicEntryOpen: () => runtime.hotel,
}));
vi.mock("@/lib/itinerary-preview/live-runtime", () => ({
  itineraryLiveContext: () => ({ intakeOpen: runtime.itinerary }),
}));
vi.mock("@/lib/analytics", () => ({ logEvent: runtime.log }));

beforeEach(() => {
  Object.assign(runtime, { host: "www.goeast.ai", arrival: true, hotel: true, itinerary: true });
  runtime.log.mockClear();
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

it("shows all three offers and three examples before the free planning block", async () => {
  const { container } = render(await HomePage());
  const offers = within(screen.getByRole("group", { name: "Personalized trip planning" }));
  const orderLinks = ["Check my trip coverage", "Compare my hotels", "Review my itinerary"];
  const orderPaths = ["/china-arrival-check", "/china-travel-cards/hotel", "/china-travel-cards/itinerary"];
  orderLinks.forEach((name, i) => expect(offers.getByRole("link", { name }).getAttribute("href")).toBe(orderPaths[i]));
  expect(offers.getAllByRole("link", { name: /see.*(sample|example|comparison)/i }).map(a => a.getAttribute("href"))).toEqual([
    "/china-arrival-check#examples", "/china-travel-cards/hotel/sample", "/china-travel-cards/itinerary#example",
  ]);
  expect(offers.getByText(/a rough route is enough/i)).toBeTruthy();
  expect(container.textContent?.indexOf("Review my itinerary")).toBeLessThan(container.textContent?.indexOf("Free travel guides") ?? 0);
});

it("merges duplicate links without hiding key trip resources or the cultural collection", async () => {
  const { container } = render(await HomePage());
  const hrefs = [...container.querySelectorAll("a")].map(a => a.getAttribute("href"));
  for (const href of [
    "/china-culture-map", "/insights/china-high-speed-rail-12306-guide",
    "/insights/alipay-vs-wechat-pay-foreigner", "/insights/china-esim-foreigner-guide",
    "/insights/google-maps-in-china-alternatives", "/insights/top-10-apps-for-china-travel",
    "/china-travel-guide", "/philosophers", "/sophies-journey", "/consult", "/skills",
  ]) expect(hrefs.filter(x => x === href), href).toHaveLength(1);
  expect(container.querySelector("#journey")).toBeTruthy();
  expect(hrefs.some(x => x?.startsWith("/sophies-journey/"))).toBe(false);
  expect(screen.getByText("What can I use for free?")).toBeTruthy();
  const schema = [...container.querySelectorAll('script[type="application/ld+json"]')]
    .map(s => JSON.parse(s.textContent!)).find(x => x["@type"] === "FAQPage");
  expect(schema.mainEntity[0].name).toBe("What can I use for free?");
});

it("keeps all real order buttons unavailable in a closed preview and offers a working public itinerary sample", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  Object.assign(runtime, { host: "go-east-preview.vercel.app", arrival: false, hotel: false, itinerary: false });
  render(await HomePage());
  expect(screen.queryByRole("link", { name: "Review my itinerary" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Compare my hotels" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Check my trip coverage" })).toBeNull();
  expect(screen.getByRole("link", { name: "See an itinerary example" }).getAttribute("href"))
    .toBe("https://www.goeast.ai/china-travel-cards/itinerary#example");
});

it("records each offer and example with a comparable home source, retaining the legacy arrival event", async () => {
  render(await HomePage());
  const clicks = [
    ["Check my trip coverage", "arrival", "offer"],
    ["See an arrival sample", "arrival", "sample"],
    ["Compare my hotels", "hotel", "offer"],
    ["See a hotel comparison", "hotel", "sample"],
    ["Review my itinerary", "itinerary", "offer"],
    ["See an itinerary example", "itinerary", "sample"],
  ];
  for (const [name, service, type] of clicks) {
    const link = screen.getByRole("link", { name });
    link.addEventListener("click", e => e.preventDefault());
    fireEvent.click(link);
    expect(runtime.log).toHaveBeenCalledWith("travel_service_link_clicked", { service, source: "home", type });
  }
  expect(runtime.log).toHaveBeenCalledWith("arrival_home_offer_clicked", { source: "home_hero" });
});

it("offers a direct jump to each available decision on narrow screens", async () => {
  const { container } = render(await HomePage());
  const jump = within(screen.getByRole("navigation", { name: "Jump to a trip service" }));
  for (const [label, id] of [
    ["Airport transfer", "arrival-home-offer-title"],
    ["Hotel choice", "hotel-home-offer-title"],
    ["Itinerary review", "home-itinerary-title"],
  ]) {
    expect(jump.getByRole("link", { name: label }).getAttribute("href")).toBe("#" + id);
    expect(container.querySelector("#" + id)).toBeTruthy();
  }
});
