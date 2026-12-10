import test from "node:test";
import assert from "node:assert/strict";
import { submit, review, accept, deliver } from "../../lib/itinerary-pilot/flow.mjs";
import { PDFDocument } from "pdf-lib";

const day=(i)=>new Date(Date.UTC(2027,0,10+i)).toISOString().slice(0,10);
const cities=["Beijing","Xi'an","Chengdu","Chongqing","Shanghai","Suzhou"];
const brief={start:day(0),end:day(12),cities,fixed:[{id:"outbound",description:"Keep the outbound long-haul booking on Jan 22."}],goal:"Keep the train days light."};
const now="2026-12-10";
function complete(){
 const stays=cities.map((city,i)=>({city,from:day(i*2),to:day(i*2+2),why:"Keep this base for two nights."}));
 const legs=stays.slice(1).map((s,i)=>({from:stays[i].city,to:s.city,date:s.from,mode:"Train",
 fromStation:"Named station A",toStation:"Named station B",status:"route_only",verifyOn:day(i*2),
 action:"Check current schedules before booking.",
 backup:"Re-time the transfer rather than risking a timed sight.",
 sourceIds:["route"]}));
 return {summary:"Leave the big travel days clear.",stays,legs,
 fixed:[{id:"outbound",action:brief.fixed[0].description,sourceIds:["brief"]}],dropped:[],
 days:Array.from({length:13},(_,i)=>({date:day(i),city:cities[Math.min(Math.floor(i/2),5)],plan:"Do not make a non-refundable timed reservation on a rail day."})),
 bookings:[{date:day(0),task:"Confirm the start city and keep the original flights.",sourceIds:["route"]}],
 sources:[{id:"route",title:"Rail operator",url:"https://www.12306.cn/en/",checkedOn:now,validThrough:day(12),kind:"route"}]};
}
const submitIt=()=>submit(brief,{id:"synthetic-six",today:now});
const quote=(draft=complete())=>review(submitIt(),{kind:"quote",draft,cents:1990,deliveryBy:"2026-12-11T06:00:00Z"},{today:now,now:"2026-12-10T12:00:00Z"});
test("six overnight stops pass intake and accepted snapshot yields a real PDF",async()=>{
 const work=quote();
 assert.equal(work.state,"quote_ready");
 assert.equal(work.brief.cities.length,6);
 const paid=accept(work,{acknowledged:true,now:"2026-12-10T12:01:00Z"});
 const out=await deliver(paid,{today:now});
 assert.equal(out.state,"delivered");
 assert.ok((await PDFDocument.load(out.pdf)).getPageCount()>=2);
});
test("an unidentified leg, stale evidence, or changes to a locked item cannot become a quote",()=>{
 const missing=complete();missing.legs.pop();
 assert.throws(()=>quote(missing),/transfer count/i);
 const stale=complete();stale.sources[0].validThrough="2026-12-09";
 assert.throws(()=>quote(stale),/evidence freshness/i);
 const changed=complete();changed.fixed[0].action="Move the fixed outbound.";
 assert.throws(()=>quote(changed),/fixed booking/i);
});
test("blocked and clarification outcomes cannot be accepted or delivered",async()=>{
 for(const kind of ["need_info","unavailable"]){
  const w=review(submitIt(),{kind,reason:"A fixed airport connection cannot be verified."},{today:now});
  assert.equal(w.state,kind);
  assert.throws(()=>accept(w,{acknowledged:true,now:"2026-12-10T12:01:00Z"}),/eligible quote/i);
  await assert.rejects(deliver(w,{today:now}),/accepted/i);
 }
});
test("dated schedules require booking-operator evidence pinned to the matching date",()=>{
 const draft=complete();draft.legs[0].status="confirmed_on_date";delete draft.legs[0].verifyOn;
 assert.throws(()=>quote(draft),/dated transport/i);
});
test("edits, late acceptance and expired proof cannot change the approved snapshot",async()=>{
 const draft=complete(), work=quote(draft);
 draft.stays[0].city="Changed";
 assert.equal(work.quote.draft.stays[0].city,"Beijing");
 assert.throws(()=>accept(work,{acknowledged:true,now:"2026-12-11T06:00:00Z"}),/expired/i);
 const accepted=accept(work,{acknowledged:true,now:"2026-12-10T12:01:00Z"});
 await assert.rejects(deliver(accepted,{today:"2027-01-25"}),/evidence freshness/i);
});
