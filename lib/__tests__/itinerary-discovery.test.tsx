import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const input = vi.hoisted(() => ({
  host: "www.goeast.ai",
  open: true,
  buyer: null as string | null,
}));

vi.mock("next/headers", () => ({ headers: async () => new Headers({ host: input.host }) }));
vi.mock("@/lib/itinerary-preview/live-runtime", () => ({
  itineraryLiveContext: () => ({ intakeOpen: input.open }),
  itineraryLiveBuyer: async () => input.buyer,
}));
vi.mock("@/lib/itinerary-preview/runtime", () => ({
  itineraryPreviewBuyer: async () => null,
  itineraryPreviewEnabled: () => true,
  itineraryOrigin: "https://preview.goeast.ai",
}));
vi.mock("@/lib/itinerary-preview/test-runtime", () => ({ itineraryTestAdapter: () => null }));
vi.mock("@/app/shanghai-arrival-check/order/preview-sign-in", () => ({ default: () => null }));
vi.mock("@/app/china-travel-cards/itinerary/request", () => ({
  default: () => null,
}));

import ItineraryPage, { generateMetadata } from "@/app/china-travel-cards/itinerary/page";
import sitemap from "@/app/sitemap";

const path = "/china-travel-cards/itinerary";
const canonical = "https://www.goeast.ai" + path;
const request = { id: "5fbc0ebc-0000-4000-8000-000000000031" };
const props = (query: Record<string, string> = {}) => ({ searchParams: Promise.resolve(query) });

describe("itinerary public discovery", () => {
  beforeEach(() => {
    input.host = "www.goeast.ai";
    input.open = true;
    input.buyer = null;
  });
  afterEach(() => vi.unstubAllEnvs());

  it("shows a usable example and pricing before login, with no direct payment link", async () => {
    const html = renderToStaticMarkup(await ItineraryPage(props()));
    expect(html).toContain('id="example"');
    expect(html).toContain('href="#example"');
    expect(html).toContain("Hangzhou");
    expect(html).toContain("Shanghai Pudong");
    expect(html).toContain("Book next");
    expect(html).toContain("Fictional example");
    expect(html).toContain("US$19.90 per trip");
    expect(html).toContain("What to submit");
    expect(html).toContain("One written PDF");
    expect(html).toContain("No booking or availability guarantee");
    expect(html).toContain("/login?next=");
    expect(html).not.toMatch(/creem\.io|secure checkout/i);
    expect(await generateMetadata(props())).toMatchObject({ alternates: { canonical } });
  });

  it("keeps private request links out of search and retains their sign-in continuation", async () => {
    const metadata = await generateMetadata(props(request));
    expect(metadata).toMatchObject({ robots: { index: false, follow: false } });
    expect(metadata.alternates).toBeUndefined();
    const html = renderToStaticMarkup(await ItineraryPage(props(request)));
    expect(html).not.toContain('id="example"');
    expect(html).toContain(encodeURIComponent(path + "?id=" + request.id));
  });

  it("does not index a closed product or expose an example as an open offer", async () => {
    input.open = false;
    expect(await generateMetadata(props())).toMatchObject({ robots: { index: false, follow: false } });
    const html = renderToStaticMarkup(await ItineraryPage(props()));
    expect(html).toContain("New requests are not open");
    expect(html).not.toContain('id="example"');
  });

  it("shows a branch preview overview without live intake or an indexable route", async () => {
    input.host = "goeast-preview.vercel.app";
    vi.stubEnv("VERCEL_ENV","preview");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF","feat/chatgpt-geo-intent-20261229");
    const html = renderToStaticMarkup(await ItineraryPage(props()));
    expect(html).toContain("Review page only");
    expect(html).toContain("https://preview.goeast.ai/china-travel-cards/itinerary");
    expect(html).not.toContain("Sign in to your GoEast account");
    expect(await generateMetadata(props())).toMatchObject({ robots: {index:false,follow:false} });
  });

  it("lists only the public production URL while the intake is open", () => {
    vi.stubEnv("VERCEL_ENV", "production");
    const results = () => sitemap().map(entry => entry.url).filter(url => url.startsWith(canonical));
    expect(results()).toEqual([canonical]);
    input.open = false;
    expect(results()).toEqual([]);
    input.open = true;
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(results()).toEqual([]);
  });
});
