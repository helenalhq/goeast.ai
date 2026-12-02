// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import ArrivalHomeHero from "./ArrivalHomeHero";

afterEach(cleanup);

it("promotes the personalized report with its exact paid coverage and a direct sample link", () => {
  render(<ArrivalHomeHero />);
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Landing in China? Know how you’ll get to your hotel.");
  const offer = screen.getByRole("region", { name: "Your personalized arrival report" });
  expect(within(offer).getByText("Shanghai Pudong (PVG) only")).toBeTruthy();
  expect(within(offer).getByText("US$12.90")).toBeTruthy();
  expect(within(offer).getByRole("link", { name: "Get my Pudong arrival plan" }).getAttribute("href")).toBe("/shanghai-arrival-check");
  expect(within(offer).getByRole("link", { name: "See a free sample" }).getAttribute("href")).toBe("/shanghai-arrival-check#examples");
});

it("keeps all five city guides free and points each link to its matching guide", () => {
  render(<ArrivalHomeHero />);
  const guides = screen.getByRole("region", { name: "Free airport guides for five cities" });
  for (const city of ["Shanghai", "Beijing", "Guangzhou", "Chongqing", "Chengdu"]) {
    expect(within(guides).getByRole("link", { name: city }).getAttribute("href")).toBe("/china-arrival-guide/" + city.toLowerCase());
  }
  expect(within(guides).getByRole("link", { name: "Compare all airports" }).getAttribute("href")).toBe("/china-arrival-guide");
});

it("shows free five-city coverage and a sample-first CTA without implying orders are open",()=>{
  render(<ArrivalHomeHero fiveCity orderingClosed />);
  expect(screen.getByText("Free guides · five cities")).toBeTruthy();
  expect(screen.getByText(/one-time price · orders not open/)).toBeTruthy();
  expect(screen.getByRole("link",{name:"Explore the arrival report"}).getAttribute("href")).toBe("/shanghai-arrival-check");
  expect(screen.queryByRole("link",{name:/get my .*plan/i})).toBeNull();
});
