// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import TravelArticleEntry from "@/components/TravelArticleEntry";

const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ logEvent: log }));
afterEach(() => { cleanup(); log.mockClear(); });

it.each([
  ["china-esim-foreigner-guide", "See a filled-in example", "/china-arrival-check#examples", "arrival", "esim_guide"],
  ["google-maps-in-china-alternatives", "See how we plan an airport transfer", "/china-arrival-check#examples", "arrival", "maps_guide"],
  ["top-10-apps-for-china-travel", "See a side-by-side hotel comparison", "/china-travel-cards/hotel/sample#where-to-stay", "hotel", "apps_guide"],
])("links %s to one free, public worked example and counts the click", (slug, name, path, service, source) => {
  render(<TravelArticleEntry slug={slug} itineraryOpen />);
  const link = screen.getByRole("link", { name });
  expect(screen.getAllByRole("link")).toHaveLength(1);
  expect(link.getAttribute("href")).toBe(path);
  link.addEventListener("click", e => e.preventDefault());
  fireEvent.click(link);
  expect(log).toHaveBeenCalledExactlyOnceWith("travel_service_link_clicked", { service, source, type: "sample" });
});

const rail = "china-high-speed-rail-12306-guide";

it("keeps the late-arrival advice available when new itineraries are closed", () => {
  render(<TravelArticleEntry slug={rail} />);
  const example = screen.getByRole("region", { name: /your flight is late/i });
  expect(example.textContent).toMatch(/before midnight.*China time/);
  expect(example.textContent).toMatch(/same-day train.*no change fee/);
  expect(example.textContent).toMatch(/later date.*fee/);
  expect(screen.getByRole("link", { name: "12306 change rules" }).getAttribute("href")).toBe("https://help.12306.cn/cms/answer/h5/00161036901159751742448a5bdbefe0");
  expect(screen.queryByRole("link", { name: "Review my itinerary" })).toBeNull();
  expect(screen.queryByRole("link", { name: /see another example/i })).toBeNull();
  expect(log).not.toHaveBeenCalled();
});

it.each([
  [false, "/china-travel-cards/itinerary"],
  [true, "https://preview.goeast.ai/china-travel-cards/itinerary"],
])("uses the correct intake host and distinguishes offer from sample (preview: %s)", (preview, url) => {
  render(<TravelArticleEntry slug={rail} itineraryOpen={!preview} itineraryPreview={preview} />);
  const offer = screen.getByRole("link", { name: "Review my itinerary" });
  const sample = screen.queryByRole("link", { name: "See another example: Hangzhou to a morning Pudong flight" });
  expect(offer.getAttribute("href")).toBe(url);
  if (preview) expect(sample).toBeNull();
  else expect(sample?.getAttribute("href")).toBe(url + "#example");
  expect(screen.getByText(/Free to submit.*US\$19\.90 only if you accept the offer/)).toBeTruthy();
  expect(Boolean(screen.queryByText(/test account.*no real payment/i))).toBe(preview);
  expect(log).not.toHaveBeenCalled();
  for (const link of sample ? [offer, sample] : [offer]) {
    link.addEventListener("click", e => e.preventDefault());
    fireEvent.click(link);
  }
  expect(log.mock.calls).toEqual([
    ["travel_service_link_clicked", { service: "itinerary", source: "rail_guide", type: "offer" }],
    ...(preview ? [] : [["travel_service_link_clicked", { service: "itinerary", source: "rail_guide", type: "sample" }]]),
  ]);
});

it("does not add offers to unrelated articles", () => {
  render(<TravelArticleEntry slug="yin-yang-explained" itineraryOpen itineraryPreview />);
  expect(screen.queryByRole("link")).toBeNull();
});

it("renders a screenshot card without collecting traveler information", () => {
  render(<TravelArticleEntry slug="china-esim-foreigner-guide" />);
  const card = screen.getByRole("region", { name: "Save this before landing" });
  for (const label of ["机场＋航站楼", "酒店中文名＋分店", "中文地址", "酒店前台电话", "师傅您好，请送我到这个地址。谢谢！"]) {
    expect(card.textContent).toContain(label);
  }
  expect(card.querySelector("form, input, textarea")).toBeNull();
  expect(log).not.toHaveBeenCalled();
});
