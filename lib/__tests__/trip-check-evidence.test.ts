import { describe,expect,it } from "vitest";
import { exampleTrip, reviewTrip } from "../trip-check";
import { connectionEvidence, lastTrainEvidence } from "../trip-check-evidence";

describe("evidence-aware preview",()=>{
  it("separates the submitted itinerary from operator information",()=>{
    const e=connectionEvidence(exampleTrip);
    expect(e?.plannedGap).toBe(90);
    expect(e?.baselineRideMinutes).toBe(40);
    expect(e?.remainingForOtherSteps).toBe(50);
    expect(e?.dateSpecificVerified).toBe(false);
    expect(e?.driverCard).toContain("虹桥火车站");
  });
  it("uses dates for midnight gaps and never rounds a short plan up",()=>{
    const e=connectionEvidence({...exampleTrip,arrivalTime:"23:49",departureDate:"2030-04-08",onwardTime:"00:19"});
    expect(e?.plannedGap).toBe(30);
    expect(e?.remainingForOtherSteps).toBe(-10);
  });
  it("does not attach a guide to the wrong station or invalid trip",()=>{
    expect(connectionEvidence({...exampleTrip,station:"Shanghai Railway Station"})).toBeNull();
    expect(connectionEvidence({...exampleTrip,arrivalDate:"2030-04-31"})).toBeNull();
    expect(connectionEvidence({...exampleTrip,onwardTime:"08:00"})).toBeNull();
  });
  it("holds contradictory listed last-train times",()=>{
    expect(lastTrainEvidence.map(x=>x.time)).toEqual(["22:00","22:15"]);
    const r=reviewTrip({...exampleTrip,arrivalTime:"22:05",station:""});
    expect(r.findings.find(f=>f.id==="late-ground")?.detail).toMatch(/not verified for your travel date/i);
    expect(r.checkoutAllowed).toBe(false);
  });
});
