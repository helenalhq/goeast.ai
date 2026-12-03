import {expect,it,vi} from "vitest";
import {arrivalEligibilityPreview} from "../arrival-live-eligibility-preview.mjs";

const origin="https://preview.goeast.ai", url=origin+"/api/arrival-orders/automatic";
const env={VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",
  ARRIVAL_ORDERS_ORIGIN:origin,ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE:"yes",ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT:"no"};
const now=()=>new Date("2026-12-03T06:50:00Z");
const deps={env,buyer:async()=>"qa",allowedBuyer:"qa",now,lookup:vi.fn(async()=>({kind:"verified",flight:{
  kind:"date_specific",flight:"NH919",operatingFlight:"NH919",origin:"NRT",airport:"PVG",date:"2026-12-05",
  localTime:"14:55",terminal:"T2",status:"scheduled",source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt:now().toISOString()}}}))};
const post=(search="eligibilityCase=pvg-new",headers={origin})=>new Request(url+"?"+search,{method:"POST",headers});
it("does not reach the provider for GET, unauthorized users, real-payment-on, wrong origin or duplicate parameters",async()=>{
  deps.lookup.mockClear();
  for(const [r,d] of [
    [post(),{...deps,buyer:async()=>"other"}],[post(),{...deps,env:{...env,ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT:"yes"}}],
    [post(),{...deps,env:{...env,VERCEL_ENV:"production"}}],
    [post(undefined,{origin:"https://other.invalid"}),deps],[post("eligibilityCase=pvg-new&eligibilityCase=pvg-unknown"),deps],
  ] as const)expect([400,404]).toContain((await arrivalEligibilityPreview(r,d)).status);
  const console=await arrivalEligibilityPreview(new Request(url+"?eligibilityQA=1"),deps);
  expect(await console.text()).toContain('method="post" action="?eligibilityCase=pvg-new"');
  expect(deps.lookup).not.toHaveBeenCalled();
});
it("qualifies a new independently dated flight without enabling payment or leaking the raw source response",async()=>{
  const r=await arrivalEligibilityPreview(post(),deps);
  expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(await r.json()).toMatchObject({state:"eligible",checkoutAllowed:false,
    snapshot:{airport:"PVG",terminal:"T2",branch:"marriott-shatr",flight:"NH919",origin:"NRT",date:"2026-12-05"}});
  expect(deps.lookup).toHaveBeenCalledWith({flight:"NH919",airport:"PVG",arrivalDate:"2026-12-05"});
});
it("holds an unverified hotel before spending any query and keeps provider-terminal absence a hold",async()=>{
  deps.lookup.mockClear();
  const r=await arrivalEligibilityPreview(post("eligibilityCase=pvg-unknown"),deps);
  expect(await r.json()).toEqual({state:"hold",reason:"hotel_unverified",checkoutAllowed:false});
  expect(deps.lookup).not.toHaveBeenCalled();
  const h=await arrivalEligibilityPreview(post(),{...deps,lookup:async()=>({kind:"hold",reason:"terminal_missing"})});
  expect(await h.json()).toEqual({state:"hold",reason:"terminal_missing",checkoutAllowed:false});
});

it.each([
  ["pek-new","PEK","T3","JL21","HND","12:00","hilton-bjscahi"],
  ["can-new","CAN","T3","SQ850","SIN","12:10","ihg-guhgh"],
  ["ckg-new","CKG","T3","SQ818","SIN","13:15","accor-b7l0"],
  ["tfu-new","TFU","T1","TG618","BKK","14:00","ihg-ctuta"],
] as const)("keeps %s on its independently reviewed exact airport and property",async(key,airport,terminal,flight,origin,localTime,branch)=>{
  const clock=()=>new Date("2026-12-03T07:05:00Z");
  const obs={kind:"date_specific",flight,operatingFlight:flight,origin,airport,date:"2026-12-05",localTime,terminal,status:"scheduled",
    source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt:clock().toISOString()}};
  const probe=(f:unknown)=>arrivalEligibilityPreview(post("eligibilityCase="+key),{...deps,now:clock,lookup:async()=>({kind:"verified",flight:f})});
  expect(await (await probe(obs)).json()).toMatchObject({state:"eligible",checkoutAllowed:false,snapshot:{airport,terminal,flight,branch}});
  expect(await (await probe({...obs,terminal:airport==="TFU"?"T2":"T1"})).json()).toMatchObject({state:"hold",checkoutAllowed:false});
});

it("selects a separately reviewed CAN T2 ride for the same hotel and still holds late exits",async()=>{
  const clock=()=>new Date("2026-12-03T07:10:00Z");
  const flight={kind:"date_specific",flight:"SQ850",operatingFlight:"SQ850",origin:"SIN",airport:"CAN",date:"2026-12-05",
    localTime:"12:10",terminal:"T2",status:"scheduled",source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt:clock().toISOString()}};
  const probe=(f:unknown)=>arrivalEligibilityPreview(post("eligibilityCase=can-new"),{...deps,now:clock,lookup:async()=>({kind:"verified",flight:f})});
  expect(await (await probe(flight)).json()).toMatchObject({state:"eligible",checkoutAllowed:false,
    snapshot:{terminal:"T2",routeId:"can-t2-signed-gtc-taxi",branch:"ihg-guhgh"}});
  expect(await (await probe({...flight,localTime:"20:00"})).json()).toEqual({state:"hold",reason:"route_unverified",checkoutAllowed:false});
});
