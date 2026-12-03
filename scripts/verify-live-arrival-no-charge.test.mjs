import { it } from "node:test";
import assert from "node:assert/strict";
import { verifyLiveArrivalNoCharge } from "./verify-live-arrival-no-charge.mjs";

const clock=()=>new Date("2026-12-03T22:58:00Z");
const env={VERCEL_ENV:"production",ARRIVAL_ORDERS_MODE:"live",ARRIVAL_ORDERS_ORIGIN:"https://www.goeast.ai",
  ARRIVAL_LIVE_FLIGHT_SOURCE:"flightbyte",ARRIVAL_LIVE_FLIGHTBYTE_KEY:"not-a-real-key-for-fixtures"};
const hotel="Courtyard by Marriott Shanghai International Tourism and Resorts Zone";
const trip={date:"2026-12-05",flight:"NH967",airport:"PVG",hotel};
const route={airport:"PVG",terminal:"T2",branch:"SHATR",routeId:"PVG-T2-SHATR-TAXI",aliases:[hotel],
  cnAddress:"上海市浦东新区秀浦路3999弄17号",hotelUrl:"https://www.marriott.com/en-us/hotels/shatr-courtyard-shanghai-international-tourism-and-resorts-zone/overview/",
  evidenceUrl:"https://www.shairport.com/enpd/czc/index.html",
  validFrom:"2026-12-04",validUntil:"2026-12-06",reviewedAt:"2026-12-03T22:30:00Z",expiresAt:"2026-12-07T00:00:00Z",
  exitFrom:"00:00",exitBefore:"24:00",report:{font:"noto-shatr",hotelName:hotel,hotelPhone:"+86 21 51509988",
  cnName:"上海国际旅游度假区万怡酒店",steps:["Follow the official taxi signs on the arrivals level of PVG Terminal 2.",
  "Use the official staffed taxi queue. Ignore unsolicited rides inside the terminal.",
  "Show the Chinese address card. Confirm late check-in directly with the hotel."]}};
const source=(responsePatch={})=>async url=>{
  assert.equal(url.origin,"https://api.flightbyte.dev");
  assert.equal(url.searchParams.get("destination"),"PVG");
  if(url.pathname.endsWith("2026-12-05"))return new Response("",{status:404});
  return Response.json({departure:{airport:{iata:"HND"}},
    arrival:{airport:{iata:"PVG"},terminal:"T2",times:{scheduledGate:{utc:"2026-12-04T17:15:00Z"}}},
    flightKey:"NH967:2026-12-04@HND-PVG",carrier:{iata:"NH"},alternates:[],
    fetchedAt:"2026-12-03T22:57:57Z",status:{phase:"scheduled",cancelled:false,diverted:false},...responsePatch});
};
const base={trip,route,env,clock};
const deny=async()=>{assert.fail("unexpected network access")};
it("renders both real file formats using one resolved match and no payment side effects",async()=>{
  const r=await verifyLiveArrivalNoCharge({...base,fetcher:source()});
  assert.equal(r.state,"rendered");assert.equal(r.providerCalls,2);assert.equal(r.terminal,"T2");
  assert.equal(r.localTime,"01:15");assert.equal(r.checkout,false);assert.equal(r.orderPersisted,false);assert.equal(r.emailSent,false);
  assert.match(r.pdf.sha256,/^[0-9a-f]{64}$/);assert.match(r.png.sha256,/^[0-9a-f]{64}$/);
});
it("rejects preview, stale flight date, and wrong property before calling the provider",async()=>{
  for(const [patch,reason] of [[{env:{...env,VERCEL_ENV:"preview"}},"production_source_missing"],
    [{trip:{...trip,date:"2026-12-04"}},"outside_window"],
    [{trip:{...trip,hotel:"Not this branch"}},"hotel_unverified"],
    [{route:{...route,expiresAt:"2026-12-03T22:00:00Z"}},"route_unreviewed"]]){
    const r=await verifyLiveArrivalNoCharge({...base,fetcher:deny,...patch});
    assert.equal(r.state,reason);assert.equal(r.providerCalls,0);
  }
});
it("fails closed for a cancelled flight and never returns raw provider data",async()=>{
  const r=await verifyLiveArrivalNoCharge({...base,fetcher:source({status:{phase:"cancelled",cancelled:true,diverted:false}})});
  assert.equal(r.state,"flight_unverified");assert.equal(r.providerCalls,2);
  assert.equal(r.pdf,undefined);assert.equal(r.png,undefined);
});
