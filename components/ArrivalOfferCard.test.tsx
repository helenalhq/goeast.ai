// @vitest-environment jsdom
import React from "react";
import {cleanup,render,screen,within} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import ArrivalOfferCard from "./ArrivalOfferCard";

afterEach(cleanup);
it("uses a compact homepage link without duplicating the pricing card",()=>{
  render(<ArrivalOfferCard placement="home" />);
  const bar=screen.getByRole("complementary",{name:"Planning a trip to China?"});
  const link=within(bar).getByRole("link",{name:/Shanghai Arrival Check.*US\$12.90/});
  expect(link.getAttribute("href")).toBe("/shanghai-arrival-check");
  expect(within(bar).queryByRole("heading")).toBeNull();
});

it("shows a separate travel offer with all destinations on Pricing",()=>{
  render(<ArrivalOfferCard placement="pricing" />);
  const card=screen.getByRole("region",{name:"Shanghai Arrival Check"});
  expect(within(card).getByText("US$12.90")).toBeTruthy();
  expect(within(card).getByText(/one-time price · no subscription/)).toBeTruthy();
  expect(within(card).getByText(/Shanghai Pudong \(PVG\)/)).toBeTruthy();
  expect(within(card).getByRole("link",{name:"See report details"}).getAttribute("href")).toBe("/shanghai-arrival-check");
  expect(within(card).getByRole("link",{name:"View free samples"}).getAttribute("href")).toBe("/shanghai-arrival-check#examples");
  expect(within(card).getByRole("link",{name:"Browse free airport guides"}).getAttribute("href")).toBe("/china-arrival-guide");
  expect(within(card).queryByRole("link",{name:/buy|checkout|order now/i})).toBeNull();
});

it("separates the future report price from free guide coverage and shows closed ordering",()=>{
  render(<ArrivalOfferCard placement="pricing" fiveCity orderingClosed />);
  const card=screen.getByRole("region",{name:"China Arrival Check"});
  expect(within(card).getByText(/free airport guides · five cities/i)).toBeTruthy();
  expect(within(card).getByText(/orders not open/i)).toBeTruthy();
  expect(within(card).getByText("US$12.90")).toBeTruthy();
  expect(within(card).queryByRole("link",{name:/buy|checkout|order now/i})).toBeNull();
});
