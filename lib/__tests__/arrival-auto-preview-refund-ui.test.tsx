// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import AutomaticStatus from "../../app/shanghai-arrival-check/order/automatic/status";

afterEach(()=>{cleanup();vi.unstubAllGlobals();});

it("replaces a ready report's links with an explicit refund after refreshing",async()=>{
  vi.stubGlobal("fetch",vi.fn()
    .mockResolvedValueOnce(Response.json({state:"completed"}))
    .mockResolvedValueOnce(Response.json({state:"refunded"})));
  render(<AutomaticStatus id="6199761a-8da4-45e0-bb10-867da0d376fe"/>);
  await screen.findByRole("link",{name:/download report/i});
  fireEvent.click(screen.getByRole("button",{name:"Refresh status"}));
  await screen.findByText("A refund was issued. This report is no longer available to download.");
  expect(screen.queryByRole("link")).toBeNull();
});

it("does not label a disputed payment as refunded",async()=>{
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(Response.json({state:"unavailable"})));
  render(<AutomaticStatus id="6199761a-8da4-45e0-bb10-867da0d376fe"/>);
  await screen.findByText("This report is no longer available to download. Contact GoEast support if this is unexpected.");
  expect(screen.queryByRole("link")).toBeNull();
});
