// @vitest-environment jsdom
import React from "react";
import {cleanup,render,screen,within} from "@testing-library/react";
import {afterEach,expect,it} from "vitest";
import ArrivalOfferCard from "./ArrivalOfferCard";

afterEach(cleanup);
it.each(["home","pricing"] as const)("offers an honest, separate travel entry on %s",placement=>{
  render(<ArrivalOfferCard placement={placement} />);
  const card=screen.getByRole("region",{name:"Shanghai Arrival Check"});
  expect(within(card).getByText("US$12.90")).toBeTruthy();
  expect(within(card).getByText(/one-time price · no subscription/)).toBeTruthy();
  expect(within(card).getByText(/Shanghai Pudong \(PVG\)/)).toBeTruthy();
  expect(within(card).getByRole("link",{name:"See report details"}).getAttribute("href")).toBe("/shanghai-arrival-check");
  expect(within(card).getByRole("link",{name:"View free samples"}).getAttribute("href")).toBe("/shanghai-arrival-check#examples");
  expect(within(card).getByRole("link",{name:"Browse free airport guides"}).getAttribute("href")).toBe("/china-arrival-guide");
  expect(within(card).queryByRole("link",{name:/buy|checkout|order now/i})).toBeNull();
});
