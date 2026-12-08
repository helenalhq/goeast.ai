import { describe, expect, it } from "vitest";
import { reviewTrip, exampleTrip } from "../trip-check";

const plan = () => structuredClone(exampleTrip);
describe("China Trip Check V1", () => {
  it("flags an implausibly short PVG to Hongqiao rail connection", () => {
    const r = reviewTrip(plan());
    expect(r.state).toBe("review");
    expect(r.findings.map(x=>x.id)).toContain("transfer-tight");
    expect(r.checkoutAllowed).toBe(false);
  });
  it("does not mark a comfortably timed connection confirmed", () => {
    const p = plan(); p.onwardTime = "17:30";
    expect(reviewTrip(p).findings.map(x=>x.id)).toContain("cross-hub");
    expect(reviewTrip(p).findings.map(x=>x.id)).not.toContain("transfer-tight");
  });
  it("handles after midnight by date", () => {
    const p = plan(); p.arrivalTime = "23:30"; p.departureDate = "2030-04-08"; p.onwardTime = "00:30";
    expect(reviewTrip(p).findings.map(x=>x.id)).toContain("transfer-tight");
    expect(reviewTrip(p).findings.map(x=>x.id)).toContain("late-ground");
  });
  it("rejects an onward leg before arrival", () => {
    const p = plan(); p.onwardTime = "09:00";
    expect(reviewTrip(p).state).toBe("invalid");
  });
  it("puts unsupported transport or unknown station on hold", () => {
    const p = plan(); p.station = "Other";
    expect(reviewTrip(p).state).toBe("hold");
  });
  it("does not guess an exact hotel branch", () => {
    const p = plan(); p.hotel = "Marriott";
    expect(reviewTrip(p).findings.map(x=>x.id)).toContain("hotel-unverified");
  });
  it("rejects more than three cities", () => {
    const p = plan(); p.cities = ["Shanghai","Beijing","Guangzhou","Chengdu"];
    expect(reviewTrip(p).state).toBe("hold");
  });
  it("rejects non-covered cities", () => {
    const p = plan(); p.cities = ["Shanghai","Xi'an"];
    expect(reviewTrip(p).state).toBe("hold");
  });
  it("rejects invalid dates and more than seven days", () => {
    const p = plan(); p.endDate = "2030-04-32";
    expect(reviewTrip(p).state).toBe("invalid");
    p.endDate = "2030-04-20";
    expect(reviewTrip(p).state).toBe("hold");
  });
  it("blocks a first city inconsistent with the arrival airport", () => {
    const p = plan(); p.cities = ["Beijing","Shanghai"]; 
    expect(reviewTrip(p).state).toBe("invalid");
  });
});
