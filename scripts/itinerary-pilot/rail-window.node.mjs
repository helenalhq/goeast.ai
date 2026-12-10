import assert from "node:assert/strict";
import { test } from "node:test";
import { submit,review,accept,deliver } from "../../lib/itinerary-pilot/flow.mjs";
import { railBookingPolicy,renderBookingWindow } from "../../lib/itinerary-pilot/rail-booking.mjs";
import { mixedWindow,today,now } from "./fixtures.mjs";

test("Beijing-Shanghai reservation window is distinct from ordinary sale and later rail legs",async()=>{
 const w=submit(mixedWindow.brief,{id:mixedWindow.id,today});
 const {decision}=mixedWindow;
 const {legs}=decision.draft;
 assert.equal(renderBookingWindow(legs[0],railBookingPolicy),"Optional 12306 reservation request: 2026-11-28 to 2026-12-11 for eligible services only. This is not a ticket or a confirmed train.");
 assert.equal(legs[0].verifyOn,"2026-12-14");
 assert.deepEqual(legs.slice(1).map(x=>x.verifyOn),["2026-12-19","2026-12-21","2026-12-24"]);
 assert.ok(legs.every(x=>x.status==="route_only"&&!x.service));
 assert.ok(legs.slice(1).every(x=>!x.reservationSourceId));
 const out=review(w,decision,{today,now});
 const artifact=await deliver(accept(out,{acknowledged:true,now}),{today});
 assert.equal(Buffer.from(artifact.pdf).subarray(0,5).toString(),"%PDF-");
});
test("reject cross-route or outdated reservation policy and do not use it as dated transport proof",()=>{
 const w=submit(mixedWindow.brief,{id:mixedWindow.id,today});
 const bad=structuredClone(mixedWindow.decision);
 bad.draft.legs[1].reservationSourceId="jinghu";
 assert.throws(()=>review(w,bad,{today,now}),/reservation policy/);
 const altered=structuredClone(mixedWindow.decision);
 altered.draft.sources.find(s=>s.id==="jinghu").url="https://www.12306.cn/en/";
 assert.throws(()=>review(w,altered,{today,now}),/reservation policy/);
 const dated=structuredClone(mixedWindow.decision);
 const first=dated.draft.legs[0];
 first.status="confirmed_on_date";first.service="G9";
 assert.throws(()=>review(w,dated,{today,now}),/Dated transport/);
});
