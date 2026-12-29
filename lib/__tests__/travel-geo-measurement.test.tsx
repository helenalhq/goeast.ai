// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { classifyTravelChannel, recordTravelGuideEntry, readTravelEntryContext, redactAnalyticsEvent } from "@/lib/travel-geo-measurement";
import { logEvent } from "@/lib/analytics";
import ItineraryRequest from "@/app/china-travel-cards/itinerary/request";
import TravelArticleEntry from "@/components/TravelArticleEntry";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { generateMetadata } from "@/app/insights/[slug]/page";
import { getInsightWithHtml } from "@/lib/insights";
import Footer from "@/components/Footer";
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@vercel/analytics", () => ({ track }));
const guide = "didi-english-guide-china";
afterEach(() => { cleanup(); track.mockClear(); sessionStorage.clear(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); window.history.replaceState(null, "", "/"); });

describe("GEO attribution and privacy", () => {
  it("classifies only coarse known hints, not a raw URL or invented source", () => {
    expect(classifyTravelChannel("https://chatgpt.com/c/private-id?token=secret", "")).toBe("chatgpt_referrer");
    expect(classifyTravelChannel("", "?utm_source=chatgpt.com&email=user%40example.com")).toBe("chatgpt_tag");
    expect(classifyTravelChannel("https://chatgpt.com.evil.test/token", "?utm_source=user%40example.com")).toBe("other_external");
    expect(classifyTravelChannel("", "")).toBe("direct_or_unknown");
  });
  it("persists only enum context for the current tab; appends it to guide CTA events", () => {
    recordTravelGuideEntry("didi_guide", "https://chatgpt.com/c/private-id?email=hidden", "?personal=secret");
    const context = { entry_guide: "didi_guide", channel_hint: "chatgpt_referrer" };
    expect(readTravelEntryContext()).toEqual(context);
    expect(Object.values(sessionStorage).join(" ")).not.toMatch(/private-id|email|hidden|secret/);
    logEvent("travel_service_link_clicked", { service: "itinerary", source: "didi_guide", type: "offer" });
    expect(track).toHaveBeenLastCalledWith("travel_service_link_clicked", { service: "itinerary", source: "didi_guide", type: "offer", ...context });
  });
  it("retains guide context on an internal landing and labels direct landing entries", () => {
    recordTravelGuideEntry("rail_guide", "", "?utm_source=chatgpt.com");
    expect(recordTravelGuideEntry("itinerary_service", "https://www.goeast.ai/insights/guide", "")).toEqual({entry_guide:"rail_guide", channel_hint:"chatgpt_tag"});
    expect(recordTravelGuideEntry("itinerary_service", "", "?utm_source=chatgpt.com")).toEqual({entry_guide:"rail_guide", channel_hint:"chatgpt_tag"});
    sessionStorage.clear();
    expect(recordTravelGuideEntry("itinerary_service", "https://chatgpt.com/", "")).toEqual({entry_guide:"itinerary_service", channel_hint:"chatgpt_referrer"});
  });
  it("rejects untrusted stored context and redacts analytics request URLs", () => {
    sessionStorage.setItem("goeast:travel-entry", JSON.stringify({ entry_guide: "somebody@example.test", channel_hint: "chatgpt_referrer" }));
    expect(readTravelEntryContext()).toEqual({});
    expect(redactAnalyticsEvent({ type: "pageview", url: "https://www.goeast.ai/insights/" + guide + "?email=secret#id" })).toEqual({ type: "pageview", url: "https://www.goeast.ai/insights/" + guide });
    expect(redactAnalyticsEvent({ type: "pageview", url: "https://www.goeast.ai/china-travel-cards/itinerary?id=private" })).toBeNull();
    expect(redactAnalyticsEvent({ type: "event", url: "https://www.goeast.ai/account/decision-reports/private-id" })).toBeNull();
  });
  it("reports intake only after successful submission, without trip content, user ID or request ID", async () => {
    const id = "5fbc0ebc-0000-4000-8000-000000000031";
    const brief = { start: "2027-02-01", end: "2027-02-07", cities: ["Fictional City"] };
    recordTravelGuideEntry("didi_guide", "", "?utm_source=chatgpt.com");
    vi.stubGlobal("fetch", vi.fn().mockImplementationOnce(() => Promise.resolve(Response.json({ error: "Try again" }, { status: 503 })))
      .mockImplementationOnce(() => Promise.resolve(Response.json({ id, version: 1, state: "submitted", brief }))));
    render(<ItineraryRequest initialId="" />);
    fireEvent.change(screen.getByLabelText("Arrival date"), { target: { value: brief.start } });
    fireEvent.change(screen.getByLabelText("Departure date"), { target: { value: brief.end } });
    fireEvent.change(screen.getByLabelText(/Cities in the order/), { target: { value: "Fictional City" } });
    fireEvent.change(screen.getByLabelText(/What do you most want/), { target: { value: "private note" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit for review" }));
    await screen.findByRole("alert");
    expect(track.mock.calls.filter(([name]) => name === "itinerary_request_submitted")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Submit for review" }));
    await screen.findByRole("heading", { name: "Your request" });
    await waitFor(() => expect(track.mock.calls.filter(([name]) => name === "itinerary_request_submitted")).toEqual([["itinerary_request_submitted", { mode: "preview", entry_guide: "didi_guide", channel_hint: "chatgpt_tag" }]]));
    expect(JSON.stringify(track.mock.calls)).not.toMatch(/Fictional City|2027-02-01|private note|5fbc0ebc/);
  });
});

describe("public guide discovery and private paths", () => {
  it("uses the same exclusions for generic and named AI crawlers; keeps public examples and skills discoverable", () => {
    const rules = robots().rules;
    expect(Array.isArray(rules)).toBe(true);
    for (const rule of Array.isArray(rules) ? rules : [rules]) {
      expect(rule.disallow).toEqual(expect.arrayContaining(["/api/", "/account", "/login", "/auth/", "/shanghai-arrival-check/order", "/china-travel-cards/hotel", "/china-travel-cards/itinerary?*id="]));
      expect(rule.allow).toEqual(expect.arrayContaining(["/", "/api/skills$", "/china-travel-cards/hotel/sample$"]));
    }
    const uris = sitemap().map(entry=>entry.url);
    expect(uris.filter(url=>url.includes("/insights/" + guide))).toEqual(["https://www.goeast.ai/insights/" + guide]);
    expect(uris.some(url=>/\/account|\/login|\/api\//.test(url))).toBe(false);
  });
  it("provides sourced DiDi answers with no unsupported price percentage and a current update date", async () => {
    const body = (await getInsightWithHtml(guide))?.content ?? "";
    expect(body).toContain("english.shanghai.gov.cn");
    expect(body).toContain("english.www.gov.cn");
    expect(body).toMatch(/Fictional example/i);
    expect(body).not.toMatch(/30.?50% cheaper/);
    const metadata = await generateMetadata({ params: Promise.resolve({ slug:guide }) });
    expect(metadata.alternates?.canonical).toBe("/insights/" + guide);
    expect(metadata.openGraph?.description).toBe(metadata.description);
    expect(sitemap().find(entry=>entry.url.endsWith(guide))?.lastModified).toEqual(new Date("2026-12-29"));
  });
  it("keeps the optional future planning CTA out of a closed guide and test-only inside Preview", () => {
    const x = render(<TravelArticleEntry slug={guide} />);
    expect(screen.queryByRole("link", {name:"Review my itinerary"})).toBeNull();
    x.rerender(<TravelArticleEntry slug={guide} itineraryPreview />);
    const link = screen.getByRole("link", {name:"Review my itinerary"});
    expect(link.getAttribute("href")).toBe("/china-itinerary-review");
    expect(screen.getByText(/no real payment/i)).toBeTruthy();
    expect(screen.getByText(/US\$19\.90 only if you accept/i)).toBeTruthy();
  });
  it("links the current Medora site, rather than the retired ChinaMed brand, from the footer", () => {
    render(<Footer />);
    expect(screen.getByRole("link", {name:"Medical Travel (Medora China)"}).getAttribute("href")).toBe("https://www.medorachina.com/");
  });
});
