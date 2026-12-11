// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Header from "./Header";

const context = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => context.pathname }));
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: {
    getUser: () => new Promise(() => {}),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  } }),
}));

afterEach(cleanup);

it("makes the main homepage action open travel services instead of skill submissions", () => {
  context.pathname = "/";
  render(<Header />);
  const nav = within(screen.getByRole("navigation"));
  expect(nav.getByRole("link", { name: "Trip services" }).getAttribute("href")).toBe("#airport-arrival");
  expect(nav.getByRole("link", { name: "Travel guides" }).getAttribute("href")).toBe("#arrival-home-guides");
  expect(nav.getByRole("link", { name: "Sign In" })).toBeTruthy();
  expect(nav.queryByRole("link", { name: "Submit" })).toBeNull();
});

it("leaves non-homepage navigation and skill-submission links alone", () => {
  context.pathname = "/skills";
  render(<Header />);
  const nav = within(screen.getByRole("navigation"));
  expect(nav.getByRole("link", { name: "Submit" }).getAttribute("href")).toBe("/submit");
  expect(nav.getByRole("link", { name: "I Ching" }).getAttribute("href")).toBe("/iching");
  expect(nav.queryByRole("link", { name: "Trip services" })).toBeNull();
});

it.each([
  "/china-travel-guide",
  "/china-arrival-guide/beijing",
  "/china-culture-map",
  "/insights/china-high-speed-rail-12306-guide",
  "/china-travel-cards/hotel/sample",
  "/china-travel-cards/itinerary",
  "/pricing",
])("keeps the travel services button where a visitor follows %s", (pathname) => {
  context.pathname = pathname;
  render(<Header />);
  const nav = within(screen.getByRole("navigation"));
  expect(nav.getByRole("link", { name: "Trip services" }).getAttribute("href"))
    .toBe(pathname === "/pricing" ? "#travel-services" : "/pricing#travel-services");
  expect(nav.queryByRole("link", { name: "Submit" })).toBeNull();
});

it("keeps the sign-in header focused instead of promoting skill submissions", () => {
  context.pathname = "/login";
  render(<Header />);
  const nav = within(screen.getByRole("navigation"));
  expect(nav.getByRole("link", { name: "GoEast.ai" })).toBeTruthy();
  expect(nav.queryByRole("link", { name: "Submit" })).toBeNull();
});
