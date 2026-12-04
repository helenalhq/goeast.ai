// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ArrivalPage from "@/app/shanghai-arrival-check/page";

const {ready}=vi.hoisted(()=>({ready:vi.fn<(host:string|null)=>Promise<boolean>>()}));
vi.mock("next/headers",()=>({headers:async()=>({get:(key:string)=>key==="host"?"www.goeast.ai":null})}));
vi.mock("@/lib/arrival-orders-runtime",()=>({arrivalPublicOrderingOpen:ready}));
vi.mock("@/lib/analytics",()=>({logEvent:vi.fn()}));
afterEach(()=>{cleanup();ready.mockReset();});

it("never advertises an order link when the server cannot accept new orders",async()=>{
  ready.mockResolvedValue(false);
  render(await ArrivalPage());
  expect(screen.queryByRole("link",{name:"Check my itinerary"})).toBeNull();
  expect(screen.getByText(/Paid reports are not available/)).toBeTruthy();
  expect(screen.getByRole("button",{name:"See the free sample"})).toBeTruthy();
});

it("only links to the internal eligibility form when ready, not to a merchant checkout",async()=>{
  ready.mockResolvedValue(true);
  render(await ArrivalPage());
  expect(ready).toHaveBeenCalledWith("www.goeast.ai");
  expect(screen.getByRole("link",{name:"Check my itinerary"}).getAttribute("href")).toBe("/shanghai-arrival-check/order");
  expect(screen.getByText(/Only verified flights and covered hotel routes/)).toBeTruthy();
  expect(screen.queryByText(/Paid reports are not available/)).toBeNull();
  expect(screen.queryAllByRole("link").every(link=>!link.getAttribute("href")?.includes("creem"))).toBe(true);
});
