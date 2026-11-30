import {expect,it} from "vitest";
import airports from "../arrival-airports.json";
import {airportResearch} from "../arrival-airport-knowledge.mjs";
const now=new Date("2026-12-01T04:00:00Z");
it("keeps a sourced research record for all eight airports across five cities",()=>{
  for(const airport of Object.keys(airports)){
    const result=airportResearch(airport,now);
    expect(result).toMatchObject({status:"research_available",airport,customerCheckoutReady:false});
    expect(result.facts?.length).toBeGreaterThan(0);
    expect(result.facts?.every((f:{url:string})=>f.url.startsWith("https://"))).toBe(true);
  }
});
it("does not substitute a terminal, infer hours or return stale facts",()=>{
  expect(airportResearch("PVG",now,"T2").facts?.[0]).toMatchObject({fact:"Official taxi pickup: Arrivals Door 26.",hours:"24h_listed"});
  expect(airportResearch("PKX",now,"Main terminal").facts?.[0]).toMatchObject({hours:"unknown"});
  expect(airportResearch("CAN",now,"T1").status).toBe("terminal_unknown");
  expect(airportResearch("CAN",now,"T2").facts?.some((f:{fact:string})=>f.fact.includes("Gate 72"))).toBe(false);
  expect(airportResearch("PVG",new Date("2026-12-09T00:00:00Z"),"T2")).toMatchObject({status:"refresh_required",facts:[]});
});
