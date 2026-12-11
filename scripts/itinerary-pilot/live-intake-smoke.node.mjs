import assert from "node:assert/strict";
import {test} from "node:test";
import {PGlite} from "@electric-sql/pglite";
import * as cfg from "../../lib/itinerary-preview/live-settings.mjs";
import * as flow from "../../lib/itinerary-preview/handler.mjs";

const live="https://www.goeast.ai", path="/api/travel-cards/itinerary";
const id="2a1c4f04-0d30-4904-a563-97c7c9835b41",op="d".repeat(64);
const now="2026-12-11T00:30:00.000Z", exp=Date.parse(now)+900_000;
const v={VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main",NEXT_PUBLIC_SUPABASE_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co",
 ITINERARY_LIVE_OPERATOR_TOKEN:op,ITINERARY_LIVE_SMOKE:id+"|"+exp};

test("no-charge smoke config is branch/origin/project/one-id gated and expires before merchant activation",()=>{
 assert.deepEqual(cfg.itineraryIntakeSmokeSettings(live,v,Date.parse(now)),{id,operator:op,expiresAt:exp});
 for(const bad of [{VERCEL_ENV:"preview"},{VERCEL_GIT_COMMIT_REF:"develop"},{NEXT_PUBLIC_SUPABASE_URL:"https://prmwojrejszfdmoqebxb.supabase.co"},
  {ITINERARY_LIVE_CREEM_PRODUCT:"prod_SensitiveProductionFixture"},{ITINERARY_LIVE_OPEN:"yes"},{ITINERARY_LIVE_SMOKE:id+"|"+(exp+7_200_000)},
  {ITINERARY_LIVE_SMOKE:id+"|"+Date.parse(now)},{ITINERARY_LIVE_OPERATOR_TOKEN:"invalid"}])
  assert.equal(cfg.itineraryIntakeSmokeSettings(live,{...v,...bad},Date.parse(now)),null);
 assert.equal(cfg.itineraryIntakeSmokeSettings("https://preview.goeast.ai",v,Date.parse(now)),null);
});

test("one authenticated synthetic production request is durable before one notice; only exact scoped grants can inspect it",async(t)=>{
 const db=new PGlite();t.after(()=>db.close());
 await db.exec("create schema itinerary_preview; create table itinerary_preview.requests(id uuid primary key, owner_id uuid not null, state text not null,packet text not null,version int not null default 1,updated_at timestamptz default now())");
 const jobs=[], sends=[], read=async()=>(await db.query("select id,owner_id,state,packet::jsonb as packet from itinerary_preview.requests")).rows;
 const opts={origin:live,db:()=>db,operator:op,id,expiresAt:exp,now:()=>now,notify:{async sendIntake(x){
  const rows=await read();assert.equal(rows.length,1);assert.equal(rows[0].state,"submitted");assert.equal(rows[0].packet.syntheticLaunchCheck,true);
  sends.push(x);return {id:"test-accepted-one"};
 }},schedule:x=>jobs.push(x)};
 const call=(url,method,token,wire)=>flow.itineraryIntakeSmoke(new Request(live+path+url,{method,headers:token?{authorization:"Bearer "+token}:{},...(wire===undefined?{}:{body:new ReadableStream({start(c){if(wire)c.enqueue(new TextEncoder().encode(wire));c.close();}}),duplex:"half"})}),opts);
 assert.equal((await call("?view=smoke-intake","POST")).status,404);
 assert.equal((await call("?view=smoke-intake&id=dc381cb8-39e0-4a72-9b8c-afdf8dce1ded","POST",op)).status,404);
 assert.equal((await call("?view=smoke-intake&id="+id,"POST",op,"nonempty")).status,404);
 assert.equal((await call("?view=smoke-intake&id="+id,"POST",op,"")).status,201);
 assert.equal((await call("?view=smoke-intake&id="+id,"POST",op)).status,409);
 assert.equal((await call("?view=operator&id="+id,"GET",op)).status,404);
 assert.equal(jobs.length,1);
 await jobs[0]();
 assert.equal(sends.length,1);
 assert.equal(sends[0].id,id);
 assert.match(sends[0].grant,/^iq1\.[a-f0-9]{64}$/);
 const good=await call("?view=operator&id="+id,"GET",sends[0].grant);
 assert.equal(good.status,200);
 assert.deepEqual(await good.json(),{id,version:1,state:"submitted",syntheticLaunchCheck:true,noticeAccepted:true});
 assert.equal((await call("?view=operator&id="+id,"POST",sends[0].grant)).status,404);
 assert.equal((await call("?view=operator&id="+id,"GET","iq1."+"0".repeat(64))).status,404);
});

test("private checkout rehearsal is restricted to one exact production fixture and never opens public intake",()=>{
 const checkoutEnv={...v,ITINERARY_LIVE_SMOKE:"checkout|"+id+"|"+exp,
 ITINERARY_LIVE_CREEM_PRODUCT:"prod_FixtureOnly900",ITINERARY_LIVE_CREEM_KEY:"creem_live_synthetic_local_only",
 ITINERARY_LIVE_WEBHOOK_SECRET:"synthetic-local-signature-only"};
 const pre=(url=live+path+"/checkout",token=op,env=checkoutEnv,method="POST",origin=live)=>
  cfg.itineraryCheckoutSmokeId(new Request(url,{method,headers:{origin,authorization:"Bearer "+token}}),env,Date.parse(now));
 assert.equal(pre(),id);
 assert.equal(pre(live+path+"/webhook"),null);
 assert.equal(pre(live+path+"/checkout?other=1"),null);
 assert.equal(pre(live+path+"/checkout","e".repeat(64)),null);
 assert.equal(pre(live+path+"/checkout",op,{...checkoutEnv,ITINERARY_LIVE_OPEN:"yes"}),null);
 assert.equal(pre(live+path+"/checkout",op,checkoutEnv,"GET"),null);
 assert.equal(pre(live+path+"/checkout",op,checkoutEnv,"POST","https://preview.goeast.ai"),null);
 assert.equal(pre(live+path+"/checkout",op,{...checkoutEnv,ITINERARY_LIVE_SMOKE:"checkout|"+id+"|"+Date.parse(now)}),null);
});

test("only that marked fictional record may reach a pending Creem checkout with public intake closed",async(t)=>{
 const {review}=await import("../../lib/itinerary-pilot/flow.mjs");
 const {testGatewayHandler}=await import("../../lib/itinerary-preview/creem-test.mjs");
 const p=new PGlite(); t.after(()=>p.close());
 await p.exec("create schema itinerary_preview;create table itinerary_preview.requests(id uuid primary key,owner_id uuid not null,state text not null,packet text not null,version int default 1,updated_at timestamptz default now(),test_checkout_id text,test_transaction_id text)");
 const work=review({id,state:"submitted",brief:{start:"2027-01-10",end:"2027-01-13",cities:["Beijing","Shanghai"],fixed:[],goal:"No-charge synthetic checkout"},submittedOn:"2026-12-11"},
  {kind:"agent",cents:1990,scope:"Internal test",deliveryBy:"2026-12-11T01:30:00Z"},{today:"2026-12-11",now});
 work.expiresAt="2026-12-11T01:15:00Z";work.syntheticLaunchCheck=true;
 await p.query("insert into itinerary_preview.requests(id,owner_id,state,packet) values($1,$1,'quote_ready',$2)",[id,JSON.stringify(work)]);
 let calls=0;
 const dep={origin:live,adapter:{origin:live,mode:"prod",workMode:"creem_live",cents:1990,product:"prod_OnlyFixture910",validUrl:()=>true,
  async verifyProduct(){return true},async checkout(){calls++; return {checkoutId:"ch_OnlyFixture910",url:"https://checkout.creem.io/ch_OnlyFixture910"};}},
  db:()=>p,now:()=>now,buyer:async()=>id,notify:{canSend:()=>true},intakeOpen:false};
 const req=(id1)=>new Request(live+path+"/checkout",{method:"POST",headers:{origin:live,"content-type":"application/json"},body:JSON.stringify({id:id1,quoteDigest:work.digest,acknowledged:true,version:1})});
 assert.equal((await testGatewayHandler(req(id),dep)).status,503);
 assert.equal((await testGatewayHandler(req(id),{...dep,intakeOpen:true})).status,404);
 assert.equal((await testGatewayHandler(req("1a1c4f04-0d30-4904-a563-97c7c9835b41"),{...dep,checkoutSmokeId:id})).status,404);
 assert.equal((await testGatewayHandler(req(id),{...dep,checkoutSmokeId:id})).status,200);
 assert.equal((await testGatewayHandler(req(id),{...dep,checkoutSmokeId:id})).status,200);
 assert.equal(calls,1);
 const r=(await p.query("select state,packet::jsonb->>'syntheticLaunchCheck' as synthetic,test_transaction_id from itinerary_preview.requests where id=$1",[id])).rows[0];
 assert.deepEqual(r,{state:"test_checkout",synthetic:"true",test_transaction_id:null});
});
