import { expect,it,vi } from "vitest";
import { checkPreviewOrderEvidence, previewRealOrder, previewRealCheckoutBlocked } from "../arrival-preview-order-evidence.mjs";
const checkedAt="2026-12-02T07:19:00Z", clock=()=>new Date("2026-12-02T07:20:00Z");
const trip={airport:"PVG",hotel:"上海国际旅游度假区万怡酒店",flight:"NH967",date:"2026-12-04",preferences:[]};
const lookup=vi.fn(async()=>({kind:"verified",flight:{kind:"date_specific",status:"estimated",flight:"NH967",
  operatingFlight:"NH967",origin:"HND",airport:"PVG",date:"2026-12-04",localTime:"01:15",terminal:"T2",
  source:{name:"FlightByte",url:"https://flightbyte.dev",checkedAt,validThrough:"2026-12-04"}}}));
const env={VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",
  ARRIVAL_ORDERS_ORIGIN:"https://preview.goeast.ai",ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE:"yes"};
it("keeps the canonical Preview intake payment fail-closed; leaves production and the existing fictional run alone",()=>{
  const ctx={test:true,origin:"https://preview.goeast.ai",fixture:false};
  expect(previewRealCheckoutBlocked(ctx)).toBe(true);
  expect(previewRealCheckoutBlocked({...ctx,fixture:true})).toBe(false);
  expect(previewRealCheckoutBlocked({...ctx,test:false})).toBe(false);
  expect(previewRealOrder(ctx,{...env,VERCEL_ENV:"production"})).toBe(false);
  expect(previewRealOrder(ctx,env)).toBe(true);
});
it("binds source evidence to the exact hotel, arrival date and terminal, but does not enable test checkout",async()=>{
  expect(await checkPreviewOrderEvidence(trip,{clock,lookup})).toMatchObject({state:"evidence_verified",checkoutAllowed:false,
    arrival:{terminal:"T2",localTime:"01:15"},hotel:{branchId:"marriott-shatr",desk:"Confirm late check-in with the hotel; your booking and room hold are not verified"},transport:{pickupId:"pvg-t2-door-26"}});
});
it("holds ambiguous hotels and expired ground facts before consuming scarce aviation quota",async()=>{
  lookup.mockClear();
  expect(await checkPreviewOrderEvidence({...trip,hotel:"Courtyard Marriott"},{clock,lookup})).toMatchObject({state:"hold",reason:"hotel_unverified",checkoutAllowed:false});
  const later=()=>new Date("2026-12-03T12:40:00Z");
  expect(await checkPreviewOrderEvidence({...trip,date:"2026-12-04"},{clock:later,lookup})).toMatchObject({state:"hold",reason:"ground_out_of_date",checkoutAllowed:false});
  expect(lookup).not.toHaveBeenCalled();
});
it("never substitutes a different terminal, guesses a missing one, or uses another vendor",async()=>{
  const f=(await lookup()).flight;
  for(const result of [{kind:"verified",flight:{...f,terminal:"T1"}},{kind:"hold",reason:"terminal_missing"}])
    expect(await checkPreviewOrderEvidence(trip,{clock,lookup:async()=>result})).toMatchObject({state:"hold",checkoutAllowed:false});
});

it("distinguishes the two CAN T3 Hilton properties and refuses an address-only match or a missing late-route fallback before calling the flight feed",async()=>{
  const can={...trip,airport:"CAN",flight:"NH923"};
  const probe=vi.fn(async()=>{throw new Error("flight lookup must not run");});
  for(const hotel of ["18 Yunlv Street","广州市白云区云旅街18号","Hilton","Hilton Baiyun"]){
    expect(await checkPreviewOrderEvidence({...can,hotel},{clock,lookup:probe})).toEqual(
      {state:"hold",reason:"hotel_unverified",checkoutAllowed:false});
  }
  for(const hotel of ["Hilton Guangzhou Baiyun Airport","Hilton Garden Inn Guangzhou Baiyun Airport","广州白云机场希尔顿酒店","广州白云机场希尔顿花园酒店"]){
    expect(await checkPreviewOrderEvidence({...can,hotel},{clock,lookup:probe})).toEqual(
      {state:"hold",reason:"route_unverified",checkoutAllowed:false});
  }
  expect(probe).not.toHaveBeenCalled();
});

it("accepts only daytime PEK T3 and Hilton Capital Airport evidence without enabling payment",async()=>{
  const day="2026-12-04";
  const now=()=>new Date("2026-12-02T13:53:00Z");
  const trip={airport:"PEK",hotel:"Hilton Beijing Capital Airport",flight:"NH961",date:day,preferences:[]};
  const flight={kind:"date_specific",status:"estimated",flight:trip.flight,operatingFlight:trip.flight,origin:"HND",
    airport:"PEK",date:day,localTime:"12:15",terminal:"T3",
    source:{name:"FlightByte",url:"https://flightbyte.dev",checkedAt:"2026-12-02T13:52:30Z",validThrough:day}};
  const source=vi.fn(async()=>({kind:"verified",flight}));
  expect(await checkPreviewOrderEvidence(trip,{clock:now,lookup:source})).toMatchObject({state:"evidence_verified",checkoutAllowed:false,
    arrival:{terminal:"T3",localTime:"12:15"},hotel:{branchId:"hilton-bjscahi",cnAddress:"北京市首都机场三号航站楼三经路1号"},
    transport:{pickupId:"pek-t3-b1-taxi"}});
  for(const f of [{...flight,localTime:"17:00"},{...flight,localTime:"23:45"},{...flight,terminal:"T2"}]){
    expect(await checkPreviewOrderEvidence(trip,{clock:now,lookup:async()=>({kind:"verified",flight:f})}))
      .toMatchObject({state:"hold",reason:"route_unverified",checkoutAllowed:false});
  }
  source.mockClear();
  expect(await checkPreviewOrderEvidence({...trip,hotel:"Hilton Beijing"},{clock:now,lookup:source}))
    .toMatchObject({state:"hold",reason:"hotel_unverified",checkoutAllowed:false});
  expect(source).not.toHaveBeenCalled();
});

it("qualifies only the checked CAN T3 international route and gives the precise conditional hotel shuttle",async()=>{
  const {bindPreviewEvidence}=await import("../arrival-preview-evidence-packet.mjs");
  const date="2026-12-04", now=()=>new Date("2026-12-02T15:05:00Z");
  const trip={airport:"CAN",hotel:"Crowne Plaza Guangzhou Huadu",flight:"NH923",date,preferences:[]};
  const flight={kind:"date_specific",status:"estimated",flight:"NH923",operatingFlight:"NH923",origin:"HND",
    airport:"CAN",date,localTime:"13:50",terminal:"T3",
    source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt:now().toISOString(),validThrough:date}};
  const get=(f:unknown)=>async()=>({kind:"verified",flight:f});
  const result=await checkPreviewOrderEvidence(trip,{clock:now,lookup:get(flight)});
  expect(result).toMatchObject({state:"evidence_verified",checkoutAllowed:false,
    hotel:{branchId:"ihg-guhgh",cnAddress:"广东省广州市花都区迎宾大道189号"},
    transport:{pickupId:"can-t3-intl-door-75-short-taxi",description:expect.stringContaining("75"),
      alternative:{pickup:"T3 departures, Door 63",firstDeparture:"12:15",lastDeparture:"22:30",
        contact:"+86 20 3690 0888",eligibility:"registered hotel guests; confirm the departure with the hotel"}}});
  const product="prod_6mUIh9LkfcmjyuSLmfByO", owner="10000000-0000-4000-8000-000000000002";
  const row={id:"10000000-0000-4000-8000-000000000001",owner_id:owner,version:1,state:"submitted",trip,product};
  expect(bindPreviewEvidence(row,result,{mode:"test",origin:env.ARRIVAL_ORDERS_ORIGIN,product,testBuyer:owner},
    {...env,ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes",ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT:"yes"},now())?.verified.arrivalEvidence.facts)
    .toMatchObject({flight:"NH923",hotelBranchId:"ihg-guhgh",pickupId:"can-t3-intl-door-75-short-taxi"});
  expect(await checkPreviewOrderEvidence(trip,{clock:now,lookup:get({...flight,terminal:null})}))
    .toEqual(expect.objectContaining({state:"hold",checkoutAllowed:false}));
  for(const changes of [{terminal:"T2"},{origin:"PEK"},{origin:"NRT"},{operatingFlight:"CA123"},{localTime:"10:44"},{localTime:"20:00"},{localTime:"23:30"}]){
    expect(await checkPreviewOrderEvidence(trip,{clock:now,lookup:get({...flight,...changes})}))
      .toEqual({state:"hold",reason:"route_unverified",checkoutAllowed:false});
  }
  const unused=vi.fn(async()=>{throw Error("provider must not be called")});
  expect(await checkPreviewOrderEvidence({...trip,date:"2026-12-03"},{clock:now,lookup:unused}))
    .toEqual({state:"hold",reason:"route_unverified",checkoutAllowed:false});
  expect(await checkPreviewOrderEvidence({...trip,flight:"CZ1234"},{clock:now,lookup:unused}))
    .toEqual({state:"hold",reason:"route_unverified",checkoutAllowed:false});
  expect(await checkPreviewOrderEvidence({...trip,date:"2026-12-05"},{clock:now,lookup:unused}))
    .toEqual({state:"hold",reason:"ground_out_of_date",checkoutAllowed:false});
  expect(await checkPreviewOrderEvidence(trip,{clock:()=>new Date("2026-12-03T15:00:01Z"),lookup:unused}))
    .toEqual({state:"hold",reason:"ground_out_of_date",checkoutAllowed:false});
  expect(unused).not.toHaveBeenCalled();
});
