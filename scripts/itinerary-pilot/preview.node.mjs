import { after, test } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { previewHandler } from "../../lib/itinerary-preview/handler.mjs";
import { cases, now } from "./fixtures.mjs";

const dir=await mkdtemp(join(tmpdir(),"goeast-itinerary-preview-test-"));
const dbname=join(dir,"preview.db");
const TARGET="https://preview.goeast.ai";
const id="e1111111-0000-4000-8000-000000000003";
const second="e1111111-0000-4000-8000-000000000007";
let db=new PGlite(dbname);
after(async()=>{await db.close();await rm(dir,{recursive:true,force:true});});
await db.exec("create role anon; create role authenticated; create role goeast_arrival_orders_runtime; create schema arrival_auto_preview; create table arrival_auto_preview.flightbyte_probe_budget(dummy int); create function arrival_auto_preview.reserve_flightbyte_probe() returns boolean language sql as 'select false';");
const migration=await readFile(new URL("../../supabase/itinerary/install-preview.sql",import.meta.url),"utf8");
await db.exec(migration);
await db.exec("set role goeast_arrival_orders_runtime");
const operator="u".repeat(48);
const getBuyer=async req=>req.headers.get("x-test-session");
let stamp=now;
const call=async (params="",body=null,{user="eb0781a0-0000-4000-8000-000000000001",op=false,origin=TARGET,url=TARGET}={})=>{
 const r=new Request(url+"/api/travel-cards/itinerary"+params,{method:body?"POST":"GET",
 headers:{origin,"content-type":"application/json",...(user?{"x-test-session":user}:{}),...(op?{authorization:"Bearer "+operator}:{})},
 ...(body?{body:JSON.stringify(body)}:{})});
 return previewHandler(r,{db:()=>db,buyer:getBuyer,operatorToken:operator,now:()=>stamp,origin:TARGET});
};
test("preview intake, private evidence quote, exact simulated settlement and download across stored restarts",async()=>{
 const order=cases[5];
 assert.equal((await call("",{action:"submit",brief:order.brief},{user:null})).status,401);
 assert.equal((await call("",{action:"submit",brief:order.brief},{origin:"https://example.net"})).status,403);
 assert.equal((await call("",{action:"submit",brief:order.brief},{url:"https://www.goeast.ai"})).status,404);
 let res=await call("",{action:"submit",brief:order.brief});
 assert.equal(res.status,201);
 const {id,version}=await res.json();
 assert.equal(version,1);
 assert.equal((await call("?id="+id,null,{user:"eb0781a0-0000-4000-8000-000000000002"})).status,404);
 assert.equal((await call("?id="+id+"&view=pdf")).status,409);
 assert.equal((await call("",{action:"review",id,version,decision:order.decision})).status,403);
 const invalid=structuredClone(order.decision);
 invalid.draft.legs.pop();
 assert.equal((await call("",{action:"review",id,version,decision:invalid},{op:true})).status,422);
 res=await call("",{action:"review",id,version,decision:order.decision},{op:true});
 assert.equal(res.status,200);
 const {offer}=await res.json();
 assert.equal(offer.cities.length,6);
 assert.equal(offer.currency,"USD");
 assert.equal(offer.cents,1990);
 assert.equal((await call("",{action:"accept",id,version,quoteDigest:offer.digest,acknowledged:true})).status,409);
 assert.equal((await call("",{action:"accept",id,version:2,quoteDigest:"bad",acknowledged:true})).status,409);
 assert.equal((await call("",{action:"accept",id,version:2,quoteDigest:offer.digest,acknowledged:false})).status,409);
 res=await call("",{action:"accept",id,version:2,quoteDigest:offer.digest,acknowledged:true});
 assert.equal(res.status,200);
 assert.equal((await res.json()).state,"awaiting_simulation");
 assert.equal((await call("",{action:"simulate_paid",id,version:3})).status,403);
 assert.equal((await call("",{action:"claim",id,version:3},{op:true})).status,409);
 assert.equal((await call("?id="+id+"&view=pdf")).status,409);
 res=await call("",{action:"simulate_paid",id,version:3},{op:true});
 const event=(await res.json()).event;
 assert.equal(event.orderId,id);
 assert.equal(event.mode,"simulation_only");
 assert.equal((await call("",{action:"simulate_paid",id,version:3},{op:true})).status,409);
 const two=await Promise.all([1,2].map(()=>call("",{action:"claim",id,version:4,eventId:event.id},{op:true})));
 assert.deepEqual(two.map(x=>x.status).sort(),[200,409]);
 await db.close();db=new PGlite(dbname);
 await db.exec("set role goeast_arrival_orders_runtime");
 assert.equal((await call("",{action:"publish",id,version:5,eventId:event.id},{op:true})).status,200);
 res=await call("?id="+id+"&view=pdf");
 assert.equal(res.status,200);
 assert.match(res.headers.get("content-type"),/application\/pdf/);
 assert.equal(Buffer.from(await res.arrayBuffer()).subarray(0,5).toString(),"%PDF-");
 assert.equal((await call("",{action:"revoke",id,version:6},{op:true})).status,200);
 assert.equal((await call("?id="+id+"&view=pdf")).status,409);
});
test("quote expiration, exact event validation and refusals never advance",async()=>{
 const {brief,decision}=cases[9];
 const created=await (await call("",{action:"submit",brief})).json();
 const noQuote=await (await call("",{action:"review",...created,decision},{op:true})).json();
 assert.equal(noQuote.state,"need_info");
 assert.equal((await call("",{action:"accept",id:created.id,version:2,quoteDigest:"bad",acknowledged:true})).status,409);
 const pending=await (await call("",{action:"submit",brief:cases[0].brief})).json();
 const q=await (await call("",{action:"review",id:pending.id,version:1,decision:cases[0].decision},{op:true})).json();
 stamp="2026-12-10T14:01:00Z";
 assert.equal((await call("",{action:"accept",id:pending.id,version:2,quoteDigest:q.offer.digest,acknowledged:true})).status,409);
 stamp=now;
 await call("",{action:"accept",id:pending.id,version:2,quoteDigest:q.offer.digest,acknowledged:true});
 await call("",{action:"simulate_paid",id:pending.id,version:3},{op:true});
 assert.equal((await call("",{action:"claim",id:pending.id,version:4,eventId:second},{op:true})).status,409);
 assert.equal((await call("",{action:"publish",id:pending.id,version:4,eventId:id},{op:true})).status,409);
});
test("migration fails closed without the isolated Preview marker",async()=>{
 const other=new PGlite();
 try{
  await other.exec("create role goeast_arrival_orders_runtime; create schema arrival_orders;");
  await assert.rejects(other.exec(migration),/isolated Preview/);
 }finally{await other.close();}
});
