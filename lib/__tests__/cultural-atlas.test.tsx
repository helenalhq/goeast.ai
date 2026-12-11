// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AtlasExplorer from "@/app/china-culture-map/AtlasExplorer";
import { atlasHrefForThinker, cityAtlas, fieldTrips, resolveAtlasSelection } from "@/lib/cultural-atlas";
import { PHILOSOPHER_SLUGS } from "@/lib/types";

const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ logEvent: log }));
afterEach(() => { cleanup(); log.mockClear(); window.history.replaceState({}, "", "/"); });

it("covers the five existing travel gateways with dated, sourced field notes", () => {
  expect(cityAtlas.map(city => city.id).sort()).toEqual(["beijing", "chengdu", "chongqing", "guangzhou", "shanghai"]);
  for (const city of cityAtlas) {
    expect(city.stops.length).toBeGreaterThanOrEqual(1);
    for (const note of city.stops) {
      expect(new URL(note.source.href).protocol).toBe("https:");
      expect(note.lookFor).toBeTruthy();
      expect(note.fit).toBeTruthy();
    }
  }
});

it("connects all eleven real profiles to a valid city stop or extension", () => {
  for (const slug of Object.keys(PHILOSOPHER_SLUGS)) {
    const href = atlasHrefForThinker(slug);
    expect(href).toBeTruthy();
    const u = new URL(href!, "https://www.goeast.ai");
    if (u.searchParams.has("city")) {
      const found = resolveAtlasSelection(u.searchParams.get("city"), u.searchParams.get("stop"));
      expect(found.stop.thinkers).toContain(slug);
    } else {
      expect(fieldTrips.some(trip => trip.id === u.hash.slice(1) && trip.thinkers.includes(slug))).toBe(true);
    }
  }
  expect(atlasHrefForThinker("unknown")).toBeUndefined();
});

it("deep links only resolve allowlisted cities and landmarks and preserve context", () => {
  expect(resolveAtlasSelection("beijing", "mohist-optics").stop.id).toBe("mohist-optics");
  expect(resolveAtlasSelection("chengdu", "mohist-optics").stop.id).toBe("qingcheng");
  expect(resolveAtlasSelection("https://invalid", null).stop.id).toBe("fish-bridge");
});

it("keeps the map and city controls in sync, resetting the stop on a city change", () => {
  const start = resolveAtlasSelection("beijing", null);
  render(<AtlasExplorer initialCity={start.city} initialStop={start.stop} />);
  expect(screen.getByRole("heading", { name: /Are the fish happy/ })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "At the Imperial College" }));
  expect(screen.getByRole("heading", { name: /How Confucius became part of school/ })).toBeTruthy();
  expect(new URLSearchParams(window.location.search).get("stop")).toBe("imperial-college");
  fireEvent.click(within(screen.getByRole("group", { name: "Map pins" })).getByRole("button", { name: "Chengdu" }));
  expect(within(screen.getByRole("group", { name: "Choose a city" })).getByRole("button", { name: /Chengdu/ }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("heading", { name: /When a mountain becomes a temple/ })).toBeTruthy();
  expect(new URLSearchParams(window.location.search).get("stop")).toBe("qingcheng");
  expect(log).toHaveBeenCalledWith("culture_atlas_city_selected",{city:"chengdu",source:"map"});
});

it("uses established traveler guides and exposes the exact place name and evidence", () => {
  const start = resolveAtlasSelection("shanghai", null);
  render(<AtlasExplorer initialCity={start.city} initialStop={start.stop} />);
  expect(screen.getByText("上海博物馆东馆 · 中国古代青铜馆")).toBeTruthy();
  expect(screen.getByRole("link", { name: /Shanghai airport guide/ }).getAttribute("href")).toBe("/china-arrival-guide/shanghai");
  expect(screen.getByRole("link", { name: /Shanghai Museum East/ }).getAttribute("href")).toMatch(/^https:/);
});
