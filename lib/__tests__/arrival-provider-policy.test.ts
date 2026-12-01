import {expect,it,vi} from "vitest";
import {selectFlightEvidence} from "../arrival-provider-policy.mjs";

const q={flight:"NH967",airport:"PVG",arrivalDate:"2026-12-02"};
const now=new Date("2026-12-01T08:05:00Z");
const flight={...q,date:q.arrivalDate,origin:"HND",operatingFlight:"NH967",terminal:"T2",localTime:"01:15",
  status:"scheduled",kind:"date_specific",source:{checkedAt:"2026-12-01T08:04:00Z"}};
const observed={kind:"verified",flight};
it("uses near-term FlightByte without spending gifted credit",async()=>{
  const primary=vi.fn().mockResolvedValue(observed), secondary=vi.fn();
  expect(await selectFlightEvidence(q,{now,primary,secondary})).toMatchObject({kind:"verified",provider:"flightbyte"});
  expect(primary).toHaveBeenCalledExactlyOnceWith(q);
  expect(secondary).not.toHaveBeenCalled();
});
it("keeps a distant provider match as planning only and skips the near-term query",async()=>{
  const future={...q,arrivalDate:"2026-12-21"};
  const primary=vi.fn(), secondary=vi.fn().mockResolvedValue({kind:"verified",flight:{...flight,date:future.arrivalDate}});
  expect(await selectFlightEvidence(future,{now,primary,secondary})).toMatchObject({kind:"plan_only"});
  expect(primary).not.toHaveBeenCalled();
});
it("does not convert a primary miss into clearance using the trial feed",async()=>{
  const primary=vi.fn().mockRejectedValue(new Error("timeout")), secondary=vi.fn().mockResolvedValue(observed);
  expect(await selectFlightEvidence(q,{now,primary,secondary})).toMatchObject({kind:"plan_only"});
});
it.each(["terminal_missing","cancelled","conflict"])("holds when fallback reports %s",async reason=>{
  const primary=vi.fn().mockResolvedValue({kind:"hold",reason:"not_found"});
  const secondary=vi.fn().mockResolvedValue({kind:"hold",reason});
  expect(await selectFlightEvidence(q,{now,primary,secondary})).toEqual({kind:"hold",reason});
});
it("never overrides a known primary cancellation or conflict",async()=>{
  const secondary=vi.fn().mockResolvedValue(observed);
  for(const reason of ["cancelled","conflict"]){
    expect(await selectFlightEvidence(q,{now,primary:async()=>({kind:"hold",reason}),secondary})).toEqual({kind:"hold",reason});
  }
  expect(secondary).not.toHaveBeenCalled();
});
it.each([{terminal:""},{airport:"SHA"},{date:"2026-12-01"},{source:{checkedAt:"2026-11-30T08:04:00Z"}}])("fails closed on bad primary data %j",async patch=>{
  const primary=async()=>({kind:"verified",flight:{...flight,...patch}});
  expect(await selectFlightEvidence(q,{now,primary})).toMatchObject({kind:"hold"});
});
