// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TravelArticleEntry from "@/components/TravelArticleEntry";
import { getInsightWithHtml } from "@/lib/insights";
import { generateMetadata } from "@/app/insights/[slug]/page";
import sitemap from "@/app/sitemap";

const slug = "best-translation-apps-china-travel";
const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ logEvent: log }));
afterEach(() => { cleanup(); log.mockClear(); });

describe("translation guide", () => {
  it("keeps the canonical URL and exposes practical search and social metadata on the new revision", async () => {
    const meta = await generateMetadata({ params: Promise.resolve({ slug }) });
    expect(meta.alternates?.canonical).toBe("/insights/" + slug);
    expect(meta.description).toMatch(/Apple Translate/);
    expect(meta.description).toMatch(/Microsoft Translator/);
    expect(meta.openGraph?.description).toBe(meta.description);
    const entries = sitemap().filter(entry => entry.url === "https://www.goeast.ai/insights/" + slug);
    expect(entries).toHaveLength(1);
    expect(entries[0].lastModified).toEqual(new Date("2026-12-29"));
  });
  it("renders direct answers, primary-source links and an offline fallback on the public article", async () => {
    const article = await getInsightWithHtml(slug);
    const container = document.createElement("div");
    container.innerHTML = article?.content ?? "";
    expect(container.querySelector('a[href*="support.apple.com/guide/iphone/"]')).not.toBeNull();
    expect(container.querySelector('a[href*="microsoft.com/en-us/translator/help/android/"]')).not.toBeNull();
    expect(container.querySelector('a[href*="english.shanghai.gov.cn"]')).not.toBeNull();
    expect(container.querySelector('a[href*="support.google.com/translate"]')).not.toBeNull();
    expect(container.textContent).toMatch(/airplane mode/i);
    expect(container.textContent).toMatch(/voice.*conversation.*online/i);
    expect(container.textContent).toMatch(/中文地址/);
    expect(container.querySelector("h1")).toBeNull();
  });
  it("leaves the free article available without directing users to an unavailable paid service", () => {
    render(<TravelArticleEntry slug={slug} />);
    expect(screen.queryByRole("link", { name: "Review my itinerary" })).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });
  it.each([
    [false, "/china-travel-cards/itinerary"],
    [true, "https://preview.goeast.ai/china-travel-cards/itinerary"],
  ])("only presents the existing offer in its permitted environment (preview: %s)", (preview, expected) => {
    render(<TravelArticleEntry slug={slug} itineraryOpen={!preview} itineraryPreview={preview} />);
    const offer = screen.getByRole("link", { name: "Review my itinerary" });
    expect(offer.getAttribute("href")).toBe(expected);
    expect(screen.getByText(/Free to submit.*US\$19\.90 only if you accept the offer/)).toBeTruthy();
    expect(Boolean(screen.queryByText(/test account.*no real payment/i))).toBe(preview);
    offer.addEventListener("click", e => e.preventDefault());
    fireEvent.click(offer);
    expect(log).toHaveBeenCalledExactlyOnceWith("travel_service_link_clicked", { service: "itinerary", source: "translation_guide", type: "offer" });
  });
});
