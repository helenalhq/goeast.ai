// @vitest-environment jsdom
import React from "react";
import {cleanup, fireEvent, render, screen, waitFor} from "@testing-library/react";
import {afterEach, describe, expect, it, vi} from "vitest";
import ItineraryRequest from "@/app/china-travel-cards/itinerary/request";

const id="5fbc0ebc-0000-4000-8000-000000000031";
const brief={start:"2027-01-13",end:"2027-01-21",cities:["Shanghai","Suzhou"]};
const offer={cents:1990,currency:"USD",deliveryBy:"2099-01-01T05:45:00Z",expiresAt:"2099-01-01T05:00:00Z",digest:"a".repeat(64),cities:brief.cities};
const reply=(data:unknown)=>Promise.resolve(new Response(JSON.stringify(data)));
afterEach(()=>{cleanup();vi.unstubAllGlobals();window.history.replaceState(null,"","/");});

describe("returning live itinerary buyer",()=>{
 it("answers a requested detail and saves on the same order",async()=>{
  const fetcher=vi.fn().mockImplementationOnce(()=>reply({id,version:2,state:"need_info",brief,reason:"Which airport?"}))
   .mockImplementationOnce(()=>reply({id,version:3,state:"submitted",brief}));
  vi.stubGlobal("fetch",fetcher);
  render(<ItineraryRequest initialId={id} live/>);
  expect((await screen.findByText("Which airport?")).textContent).toBe("Which airport?");
  fireEvent.change(screen.getByRole("textbox",{name:"Add the requested detail"}),{target:{value:"Pudong (PVG)."}});
  fireEvent.click(screen.getByRole("button",{name:"Send detail"}));
  await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(2));
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({action:"clarify",id,version:2,answer:"Pudong (PVG)."});
  expect((await screen.findByText(/Save this link/)).textContent).toMatch(/No payment has been taken/i);
  expect(window.location.search).toBe("?id="+id);
 });
 it("offers a fresh review instead of payment for an expired unpaid offer",async()=>{
  const fetcher=vi.fn().mockImplementationOnce(()=>reply({id,version:4,state:"quote_ready",brief,offer:{...offer,expired:true}}))
   .mockImplementationOnce(()=>reply({id,version:5,state:"submitted",brief}));
  vi.stubGlobal("fetch",fetcher);
  render(<ItineraryRequest initialId={id} live/>);
  fireEvent.click(await screen.findByRole("button",{name:"Request an updated offer"}));
  expect(screen.queryByRole("button",{name:"Continue to secure checkout"})).toBeNull();
  await waitFor(()=>expect(fetcher).toHaveBeenCalledTimes(2));
  expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({action:"refresh_offer",id,version:4});
 });
 it("shows the pre-payment button for a current offer but never replaces a previously opened checkout",async()=>{
  vi.stubGlobal("fetch",vi.fn().mockImplementationOnce(()=>reply({id,version:4,state:"quote_ready",brief,offer:{...offer,expired:false}})));
  const w=render(<ItineraryRequest initialId={id} live/>);
  const button=await screen.findByRole("button",{name:"Continue to secure checkout"});
  expect((button as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("checkbox"));
  expect((button as HTMLButtonElement).disabled).toBe(false);
  w.unmount();
  vi.stubGlobal("fetch",vi.fn().mockImplementationOnce(()=>reply({id,version:6,state:"test_checkout",brief,offer:{...offer,expired:true}})));
  render(<ItineraryRequest initialId={id} live/>);
  expect((await screen.findByText(/checking the existing checkout/i)).textContent).toMatch(/Do not pay again/i);
  expect(screen.queryByRole("button",{name:"Continue to secure checkout"})).toBeNull();
  expect(screen.queryByRole("button",{name:"Request an updated offer"})).toBeNull();
 });
});
