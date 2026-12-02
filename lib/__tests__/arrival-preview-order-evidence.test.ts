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
