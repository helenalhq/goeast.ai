import {describe,expect,it} from "vitest";
import {evaluateArrivalEligibility} from "../arrival-live-eligibility.mjs";
const now=new Date("2026-12-03T06:45:00Z");
const airports=[
  ["PVG","T2","NH967","Shanghai Airport Courtyard","01:15"],
  ["PEK","T3","NH961","Capital Airport Hilton","12:15"],
  ["CAN","T3","NH923","Guangzhou Huadu Crowne Plaza","13:50"],
  ["CKG","T3","SQ818","Shuanglong Avenue ibis","13:15"],
  ["TFU","T1","SQ846","Tianfu Airport Zone Holiday Inn Express","06:55"],
] as const;
function fixture(index=0,day="2026-12-04"){
  const [airport,terminal,code,hotel,localTime]=airports[index];
  return {now, capacity:"available",trip:{airport,date:day,flight:code,hotel},
    registry:{version:"v1",entries:[{airport,terminal,branch:"branch-1",aliases:[hotel],cnAddress:"测试酒店地址",
      routeId:"route-1",exitFrom:"00:00",exitBefore:"23:59",evidenceUrl:"https://airport.example/transport",
      hotelUrl:"https://hotel.example/directions",reviewedAt:"2026-12-02T02:00:00Z",
      validFrom:"2026-12-03",validUntil:"2026-12-08",expiresAt:"2026-12-06T03:00:00Z"}]},
    flight:{kind:"date_specific",status:"scheduled",airport,terminal,flight:code,operatingFlight:code,origin:"HND",date:day,
      localTime,source:{name:"provider",url:"https://provider.example/docs",checkedAt:"2026-12-03T06:40:00Z"}},
  };
}
const run=(patch:Record<string,unknown>)=>evaluateArrivalEligibility({...fixture(),...patch});
describe("read-only new-itinerary eligibility, not a checkout authorization",()=>{
  it.each(airports.map((a,i)=>[a[0],i] as const))("derives a dated snapshot for a reviewed %s trip",(_airport,index)=>{
    const input=fixture(index);
    expect(evaluateArrivalEligibility(input)).toMatchObject({state:"eligible",checkoutAllowed:false,
      snapshot:{date:input.trip.date,airport:input.trip.airport,terminal:input.flight.terminal,branch:"branch-1",
        registryVersion:"v1",flight:input.trip.flight,flightCheckedAt:input.flight.source.checkedAt,expiresAt:"2026-12-03T06:55:00.000Z"}});
  });
  it("accepts a previously unseen next date without mutating or reusing the previous observation",()=>{
    const input=fixture(4,"2026-12-05");
    expect(evaluateArrivalEligibility(input)).toMatchObject({state:"eligible",snapshot:{date:"2026-12-05",airport:"TFU"}});
    expect(evaluateArrivalEligibility({...input,flight:fixture(4).flight})).toMatchObject({state:"hold",reason:"flight_mismatch"});
  });
  it("separates unavailable provider capacity from unsupported dates and missing evidence",()=>{
    expect(run({capacity:"exhausted"})).toMatchObject({state:"hold",reason:"capacity"});
    expect(evaluateArrivalEligibility(fixture(0,"2026-12-06"))).toMatchObject({state:"hold",reason:"outside_window"});
    expect(run({flight:undefined})).toMatchObject({state:"hold",reason:"flight_unavailable"});
  });
  it("does not turn a missing exact branch or stale/cancelled evidence into a recommendation",()=>{
    const i=fixture(3);
    expect(evaluateArrivalEligibility({...i,trip:{...i.trip,hotel:"ibis"}})).toMatchObject({state:"hold",reason:"hotel_unverified"});
    expect(evaluateArrivalEligibility({...i,flight:{...i.flight,status:"cancelled"}})).toMatchObject({state:"hold",reason:"flight_cancelled"});
    expect(evaluateArrivalEligibility({...i,flight:{...i.flight,terminal:"T2"}})).toMatchObject({state:"hold",reason:"route_unverified"});
    expect(evaluateArrivalEligibility({...i,registry:{...i.registry,entries:[{...i.registry.entries[0],expiresAt:"2026-12-03T06:44:59Z"}]}}))
      .toMatchObject({state:"hold",reason:"ground_stale"});
    expect(evaluateArrivalEligibility({...i,flight:{...i.flight,source:{...i.flight.source,checkedAt:"2026-12-03T06:29:00Z"}}}))
      .toMatchObject({state:"hold",reason:"flight_stale"});
  });
  it("holds when the modeled landside exit crosses midnight beyond the reviewed day",()=>{
    const i=fixture();
    expect(evaluateArrivalEligibility({...i,flight:{...i.flight,localTime:"23:20"}})).toMatchObject({state:"hold",reason:"route_unverified"});
  });
});

it("does not grant checkout for a mutable alias or a competing active route",()=>{
  const i=fixture(4);
  const first=i.registry.entries[0];
  expect(evaluateArrivalEligibility({...i,registry:{...i.registry,entries:[first,{...first,branch:"wrong-branch"}]}}))
    .toEqual({state:"hold",reason:"hotel_ambiguous",checkoutAllowed:false});
  expect(evaluateArrivalEligibility({...i,registry:{...i.registry,entries:[first,{...first,routeId:"second-route"}]}}))
    .toEqual({state:"hold",reason:"route_ambiguous",checkoutAllowed:false});
  const result=evaluateArrivalEligibility(i);
  expect(result.checkoutAllowed).toBe(false);
  if(result.state!=="eligible")throw new Error("expected an eligible sealed result");
  expect(Object.isFrozen(result.snapshot)).toBe(true);
});

it("uses China local dates and holds any ground evidence expiring before arrival",()=>{
  const i=fixture(0);
  expect(evaluateArrivalEligibility({...i,now:new Date("2026-12-03T16:00:00Z")})).toMatchObject({state:"hold",reason:"outside_window"});
  expect(evaluateArrivalEligibility({...i,registry:{...i.registry,entries:[{...i.registry.entries[0],expiresAt:"2026-12-03T16:00:00Z"}]}}))
    .toMatchObject({state:"hold",reason:"ground_stale"});
  expect(evaluateArrivalEligibility({...i,flight:{...i.flight,kind:"seasonal_schedule"}}))
    .toMatchObject({state:"hold",reason:"flight_unavailable"});
});
