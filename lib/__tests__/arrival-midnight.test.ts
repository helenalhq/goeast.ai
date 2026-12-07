import {expect,it} from "vitest";
import {evaluateArrivalEligibility,hasPotentialArrivalRoute} from "../arrival-live-eligibility.mjs";
import {buildVerifiedArrivalReport} from "../arrival-verified-report.mjs";

const trip={airport:"PVG",date:"2026-12-31",flight:"NH967",hotel:"Exact Hotel"};
const now=new Date("2026-12-30T10:00:00Z");
const route={airport:"PVG",terminal:"T2",branch:"x",routeId:"day",aliases:[trip.hotel],
  cnAddress:"测试地址一号",hotelUrl:"https://example.test/hotel",evidenceUrl:"https://example.test/taxi",
  validFrom:"2026-12-31",validUntil:"2027-01-01",reviewedAt:"2026-12-30T08:00:00Z",expiresAt:"2027-01-02T01:00:00Z",
  exitFrom:"00:00",exitBefore:"24:00",report:{font:"example",hotelName:trip.hotel,hotelPhone:"+86 21 00000000",
  cnName:"测试酒店",steps:["Follow taxi signs","Use the official queue","Show the address card"]}};
function check(localTime:string,entries:typeof route[]){
  const registry={version:"reviewed-1",entries};
  const flight={...trip,terminal:"T2",localTime,origin:"HND",operatingFlight:"NH967",kind:"date_specific",status:"estimated",
    source:{name:"Fixture",url:"https://example.test/flight",checkedAt:now.toISOString()}};
  const result=evaluateArrivalEligibility({trip,flight,registry,now,capacity:"available"});
  return {result,registry};
}
it.each([["22:28","2026-12-31T23:58"],["22:29","2026-12-31T23:59"],["22:30","2027-01-01T00:00"],["23:35","2027-01-01T01:05"]])(
  "uses reviewed local exit day and time for a %s landing",(landing,exit)=>{
    const {result,registry}=check(landing,[route]);
    expect(result).toMatchObject({state:"eligible",checkoutAllowed:false,snapshot:{date:trip.date,expectedExitLocal:exit}});
    if(result.state!=="eligible")throw new Error("expected eligible");
    expect(buildVerifiedArrivalReport(result.snapshot,registry)?.routeId).toBe("day");
    expect(buildVerifiedArrivalReport({...result.snapshot,expectedExitLocal:"2026-12-31T00:00"},registry)).toBeNull();
  }
);
it("does not silently extend 23:59 to midnight",()=>{
  expect(check("22:29",[{...route,exitBefore:"23:59"}]).result).toMatchObject({state:"hold",reason:"route_unverified"});
});
it("does not accept the previous day's-only verification after midnight",()=>{
  const {result}=check("23:35",[{...route,validUntil:"2026-12-31"}]);
  expect(result).toMatchObject({state:"hold",reason:"ground_stale"});
  const valid=check("23:35",[route]).result;
  if(valid.state!=="eligible")throw new Error("expected eligible");
  expect(buildVerifiedArrivalReport(valid.snapshot,{version:"reviewed-1",entries:[{...route,validUntil:"2026-12-31"}]})).toBeNull();
});
it("chooses a separately verified overnight route, not the previous day's window",()=>{
  const {result,registry}=check("23:35",[
    {...route,exitFrom:"21:00",validUntil:"2026-12-31"},
    {...route,routeId:"night",exitBefore:"06:00",validFrom:"2027-01-01"}]);
  expect(result).toMatchObject({state:"eligible",snapshot:{routeId:"night"}});
  if(result.state!=="eligible")throw new Error("expected eligible");
  expect(buildVerifiedArrivalReport(result.snapshot,registry)?.routeId).toBe("night");
});
it("does not treat 24:00 as a route start, nor assume a wrapped window",()=>{
  for(const entry of [{...route,exitFrom:"24:00"},{...route,exitFrom:"21:00",exitBefore:"06:00"}])
    expect(check("23:35",[entry]).result).toMatchObject({state:"hold",reason:"route_unverified"});
});
it("rejects evidence expiring exactly at the cross-midnight exit",()=>{
  const {result}=check("23:35",[{...route,expiresAt:"2026-12-31T17:05:00Z"}]);
  expect(result).toMatchObject({state:"hold",reason:"ground_stale"});
});

it("only advertises new quotes if some route overlaps a possible China-time exit",()=>{
  const retained=(entry:typeof route)=>hasPotentialArrivalRoute({version:"fixture",entries:[entry]},now);
  const overnight={...route,validFrom:"2027-01-02",validUntil:"2027-01-02"};
  expect(retained({...overnight,exitFrom:"01:29"})).toBe(true);
  expect(retained({...overnight,exitFrom:"01:30"})).toBe(false);
  expect(retained({...overnight,exitFrom:"01:29",expiresAt:"2027-01-01T17:29:00Z"})).toBe(false);
  expect(retained({...route,validUntil:"2026-12-31",exitBefore:"01:30"})).toBe(false);
  expect(retained({...route,validUntil:"2026-12-31",exitBefore:"01:31"})).toBe(true);
});
