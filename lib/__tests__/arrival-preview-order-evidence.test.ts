import { expect,it,vi } from "vitest";
import { checkPreviewOrderEvidence, previewRealOrder, previewRealCheckoutBlocked } from "../arrival-preview-order-evidence.mjs";
const checkedAt="2026-12-01T12:39:00Z", clock=()=>new Date("2026-12-01T12:40:00Z");
const trip={airport:"PVG",hotel:"上海国际旅游度假区万怡酒店",flight:"NH967",date:"2026-12-02",preferences:[]};
const lookup=vi.fn(async()=>({kind:"verified",flight:{kind:"date_specific",status:"estimated",flight:"NH967",
  operatingFlight:"NH967",origin:"HND",airport:"PVG",date:"2026-12-02",localTime:"00:36",terminal:"T2",
  source:{name:"FlightByte",url:"https://flightbyte.dev",checkedAt,validThrough:"2026-12-02"}}}));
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
    arrival:{terminal:"T2",localTime:"00:36"},hotel:{branchId:"marriott-shatr"},transport:{pickupId:"pvg-t2-door-26"}});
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
