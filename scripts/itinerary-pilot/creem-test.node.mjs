import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { after, test } from "node:test";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { previewHandler } from "../../lib/itinerary-preview/handler.mjs";
import { createTestAdapter, testGatewayHandler, testFulfillmentJobs } from "../../lib/itinerary-preview/creem-test.mjs";
import {cases,now} from "./fixtures.mjs";

const url="https://preview.goeast.ai",owner="fb8010a3-0000-4000-8000-000000000001",outsider="fb8010a3-0000-4000-8000-000000000002";
const product="prod_SyntheticItineraryQA01",key="creem_test_local_fixture_not_a_merchant_key",secret="local-hmac-fixture-only-not-a-merchant-secret";
const operator="u".repeat(48);
let checkout="ch_ItiTestBooking01",providerOrder="ord_ItiTestBooking01",txn="tran_ItiTestBooking01";
const client=new PGlite();
after(()=>client.close());
await client.exec("create role anon; create role authenticated; create role goeast_arrival_orders_runtime; create role goeast_itinerary_preview_runtime; create schema arrival_auto_preview; create table arrival_auto_preview.flightbyte_probe_budget(dummy int); create function arrival_auto_preview.reserve_flightbyte_probe() returns boolean language sql as 'select false';");
for(const name of ["install-preview.sql","scope-preview-role.sql","install-creem-test.sql"])
 await client.exec(await readFile(new URL("../../supabase/itinerary/"+name,import.meta.url),"utf8"));
await client.exec("set role goeast_itinerary_preview_runtime");

let checkoutPayload, stamp=now, creations=0, reads=0, testState="paid", testMode="test", testAmount=1990, wrongOrder=false, merchantSku=product, pendingTest="pending", settledTimestamp="2026-12-10T12:04:00Z", forceNetworkError=false, forceReadFailure=false;
const meta=()=>checkoutPayload?.metadata;
const provider=async(u,init)=>{
 assert.equal(new URL(u).origin,"https://test-api.creem.io");
 assert.equal(init.headers["x-api-key"],key);
 assert.equal(init.redirect,"error");
 const p=new URL(u).pathname;
 if(p==="/v1/products")return Response.json({id:merchantSku,name:"GoEast China Itinerary Check (Preview Test)",mode:"test",billing_type:"onetime",price:1990,currency:"USD"});
 if(p==="/v1/checkouts"&&init.method==="POST"){
  creations++;
  if(forceNetworkError)throw Error("Lost response");
  checkoutPayload=JSON.parse(init.body);
  return Response.json({id:checkout,status:pendingTest,mode:"test",product,request_id:checkoutPayload.request_id,
   success_url:checkoutPayload.success_url,checkout_url:"https://www.creem.io/test/checkout/"+product+"/"+checkout,metadata:meta()});
 }
 reads++;
 if(forceReadFailure)throw Error("Temporary upstream failure");
 if(p==="/v1/checkouts")return Response.json({id:checkout,mode:testMode,status:"completed",product,request_id:checkoutPayload.request_id,
  order:{id:wrongOrder?"ord_AnotherOrder989":providerOrder,mode:testMode,transaction:txn,product,status:"paid",currency:"USD",type:"onetime",amount:1990},metadata:meta()});
 if(p==="/v1/transactions")return Response.json({id:txn,mode:testMode,order:providerOrder,type:"payment",status:testState,currency:"USD",amount:testAmount,amount_paid:testAmount+150,tax_amount:150,refunded_amount:testState==="paid"?0:100,discount_amount:0,created_at:Date.parse(settledTimestamp)});
 throw Error("Unexpected provider endpoint "+p);
};
const adapter=createTestAdapter({enabled:true,product,apiKey:key,secret,fetcher:provider});
let schedule;
const deps={origin:url,adapter,db:()=>client,buyer:async r=>r.headers.get("x-fixture-user"),operatorToken:operator,now:()=>stamp};
const request=(where,body,{which=owner,op=false,sign=false,origin=url}={})=>{
 const raw=body===undefined?undefined:typeof body==="string"?body:JSON.stringify(body);
 return new Request(url+where,{method:raw===undefined?"GET":"POST",headers:{origin,"content-type":"application/json",
  ...(which?{"x-fixture-user":which}:{}),...(op?{authorization:"Bearer "+operator}:{}),
  ...(sign?{"creem-signature":createHmac("sha256",secret).update(raw).digest("hex")}:{}),},body:raw});
};
const website=(params,body,opts)=>previewHandler(request("/api/travel-cards/itinerary"+params,body,opts),deps);
const start=(s,opts)=>testGatewayHandler(request("/api/travel-cards/itinerary/test-checkout",s,opts),deps);
const hook=(s,opts)=>testGatewayHandler(request("/api/travel-cards/itinerary/test-webhook",s,opts),{...deps,schedule});
async function quote(){
 const b=await (await website("",{action:"submit",brief:cases[5].brief})).json();
 const out=await website("",{action:"review",id:b.id,version:1,decision:cases[5].decision},{op:true});
 assert.equal(out.status,200);
 const r=await out.json();
 return {id:r.id,version:r.version,quoteDigest:r.offer.digest,acknowledged:true};
}
const paid=(id="evt_ItiTestBooking01")=>({id,eventType:"checkout.completed",object:{id:checkout,mode:"test",status:"completed",product,request_id:checkoutPayload.request_id,order:{id:providerOrder,transaction:txn},metadata:{...meta()}}});

test("dedicated test checkout, provider settlement, one durable event and buyer PDF",async()=>{
 const q=await quote();
 assert.equal((await start(q,{which:outsider})).status,404);
 assert.equal((await start(q,{origin:"https://goeast.ai"})).status,403);
 assert.equal((await start({...q,quoteDigest:"b".repeat(64)})).status,409);
 assert.equal((await start({...q,acknowledged:false})).status,409);
 const pair=await Promise.all([start(q),start(q)]);
 assert.equal(creations,1);
 assert.ok(pair.some(r=>r.status===200));
 const first=await pair.find(r=>r.status===200).json();
 assert.equal(first.mode,"creem_test");
 assert.equal(first.url,"https://www.creem.io/test/checkout/"+product+"/"+checkout);
 assert.equal((await website("?view=pdf&id="+q.id)).status,409);
 assert.equal((await website("",{action:"simulate_paid",id:q.id,version:3},{op:true})).status,409);
 assert.equal((await hook(paid())).status,401);
 const unrelated=paid();
 unrelated.object.product="prod_OtherTestFixture";
 unrelated.object.metadata.offer_id="another_product";
 let skipped=await hook(unrelated,{sign:true});
 assert.equal(skipped.status,200);
 assert.deepEqual(await skipped.json(),{received:true,ignored:true});
 assert.equal(reads,0);
 const mismatch=paid();
 mismatch.object.metadata.quote_digest="a".repeat(64);
 assert.equal((await hook(mismatch,{sign:true})).status,409);
 assert.equal(reads,0);
 const different=paid();
 different.object.mode="prod";
 assert.equal((await hook(different,{sign:true})).status,409);
 assert.equal((await hook(paid(),{sign:true})).status,503);  // clock is still earlier than payment
 stamp="2026-12-10T12:05:00Z";
 testAmount=1989;
 assert.equal((await hook(paid(),{sign:true})).status,503);
 testAmount=1990; wrongOrder=true;
 assert.equal((await hook(paid(),{sign:true})).status,503);
 wrongOrder=false; testMode="prod";
 assert.equal((await hook(paid(),{sign:true})).status,503);
 testMode="test"; testState="refunded";
 assert.equal((await hook(paid(),{sign:true})).status,503);
 assert.equal((await testFulfillmentJobs(client)).length,0);
 testState="paid";
 const deliveries=await Promise.all([hook(paid(),{sign:true}),hook(paid(),{sign:true})]);
 assert.deepEqual(deliveries.map(r=>r.status),[200,200]);
 const jobs=await testFulfillmentJobs(client);
 assert.equal(jobs.length,1);
 assert.equal(jobs[0].id,q.id);
 assert.equal(jobs[0].event.mode,"creem_test");
 const j=jobs[0],grant={id:j.id,version:j.version,eventId:j.event.id};
 assert.equal((await website("",{action:"claim",...grant},{op:true})).status,200);
 assert.equal((await testFulfillmentJobs(client)).length,0);
 assert.equal((await website("",{action:"publish",...grant,version:j.version+1},{op:true})).status,200);
 assert.equal((await website("?view=pdf&id="+q.id,undefined,{which:outsider})).status,404);
 const pdf=await website("?view=pdf&id="+q.id);
 assert.equal(pdf.status,200);
 assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(),"%PDF-");
 assert.equal((await hook(paid("evt_ReplayedWithAnotherId"),{sign:true})).status,200);
 assert.equal((await testFulfillmentJobs(client)).length,0);
 testState="refunded";
 assert.equal((await website("?view=pdf&id="+q.id)).status,409);
 testState="paid";
});
test("signed Test payment after quote expiry is parked, never dispatched",async()=>{
 checkout="ch_ItiTestLate02";providerOrder="ord_ItiTestLate02";txn="tran_ItiTestLate02";
 stamp="2026-12-10T12:10:00Z";
 const q=await quote();
 assert.equal((await start(q)).status,200);
 stamp="2026-12-10T13:12:00Z";settledTimestamp="2026-12-10T13:11:00Z";
 const r=await hook(paid("evt_ItiTestLate02"),{sign:true});
 assert.deepEqual(await r.json(),{received:true,queued:false});
 const b=await (await website("?id="+q.id)).json();
 assert.equal(b.state,"payment_review");
 assert.equal((await testFulfillmentJobs(client)).length,0);
 assert.equal((await website("?view=pdf&id="+q.id)).status,409);
 stamp="2026-12-10T12:05:00Z";
});
test("no live API, no stale quote, no duplicate session after an ambiguous provider failure",async()=>{
 assert.equal(createTestAdapter({enabled:true,product,apiKey:"creem_live_fake",secret,fetcher:provider}),null);
 assert.equal(createTestAdapter({enabled:true,product:"prod_6MOYGOGV5LieGjAxTNG2PL",apiKey:key,secret}),null);
 assert.equal(createTestAdapter({enabled:false,product,apiKey:key,secret}),null);
 const q=await quote();
 const count=creations;
 merchantSku="prod_SomeOtherGoods";
 assert.equal((await start(q)).status,503);
 assert.equal(creations,count);
 merchantSku=product;
 stamp="2026-12-10T13:06:00Z";
 assert.equal((await start(q)).status,409);
 stamp="2026-12-10T12:05:00Z";
 forceNetworkError=true;
 const unclear=await quote();
 assert.equal((await start(unclear)).status,503);
 forceNetworkError=false;
 assert.equal((await start({...unclear,version:3})).status,409);
 assert.equal(creations,count+1);
});

test("verified callback automatically renders one exact-order PDF and does not signal other orders",async()=>{
 checkout="ch_ItiTestAuto03";providerOrder="ord_ItiTestAuto03";txn="tran_ItiTestAuto03";
 stamp="2026-12-10T12:20:00Z";settledTimestamp="2026-12-10T12:21:00Z";
 const request=await quote(), unrelated=await quote();
 assert.equal((await start(request)).status,200);
 stamp="2026-12-10T12:22:00Z";
 const callbacks=[];
 schedule=f=>callbacks.push(f);
 try{
  const event=paid("evt_ItiTestAuto03");
  assert.equal((await hook(event,{sign:true})).status,200);
  assert.equal((await hook(event,{sign:true})).status,200);
  assert.equal(callbacks.length,2);
  await Promise.all(callbacks.map(f=>f()));
  let got=await (await website("?id="+request.id)).json();
  assert.equal(got.state,"ready");
  assert.equal(got.version,7);
  assert.equal((await website("?view=pdf&id="+request.id)).status,200);
  got=await (await website("?id="+unrelated.id)).json();
  assert.equal(got.state,"quote_ready");
  assert.equal((await testFulfillmentJobs(client)).length,0);
 }finally{schedule=undefined;}
});

test("transient worker failure preserves a repairable job so a signed retry resumes",async()=>{
 checkout="ch_ItiTestRetry04";providerOrder="ord_ItiTestRetry04";txn="tran_ItiTestRetry04";
 stamp="2026-12-10T12:23:00Z";settledTimestamp="2026-12-10T12:24:00Z";
 const q=await quote();
 assert.equal((await start(q)).status,200);
 stamp="2026-12-10T12:25:00Z";
 const steps=[];
 schedule=f=>steps.push(f);
 try{
  const signed=paid("evt_ItiTestRetry04");
  assert.equal((await hook(signed,{sign:true})).status,200);
  forceReadFailure=true;
  await steps.shift()();
  assert.equal((await testFulfillmentJobs(client)).length,1);
  assert.equal((await website("?view=pdf&id="+q.id)).status,409);
  forceReadFailure=false;
  assert.equal((await hook(signed,{sign:true})).status,200);
  await steps.shift()();
  assert.equal((await website("?view=pdf&id="+q.id)).status,200);
  assert.equal((await testFulfillmentJobs(client)).length,0);
 }finally{schedule=undefined;forceReadFailure=false;}
});

test("an undrafted Test offer wakes Emma after payment and only fresh substantiated work can publish",async()=>{
 checkout="ch_ItiAgentWait05";providerOrder="ord_ItiAgentWait05";txn="tran_ItiAgentWait05";
 stamp="2026-12-10T12:30:00Z";settledTimestamp="2026-12-10T12:31:00Z";
 const newOrder=async()=>await (await website("",{action:"submit",brief:cases[5].brief})).json();
 const q=await newOrder(), other=await newOrder();
 const outbox=new Map();
 let networkFail=false;
 const notify={canSend:id=>id===q.id,send:async n=>{
  assert.doesNotMatch(JSON.stringify(n),/Xi.an|Beijing|Chengdu|traveler/i);
  if(networkFail)throw Error("mail unavailable");
  outbox.set(n.id,n);
  return {id:"internal-fixture-mail"};
 }};
 const agentDeps={...deps,notify};
 const call=(params,body,options,grant)=> {
  const req=request("/api/travel-cards/itinerary"+params,body,options);
  if(grant)req.headers.set("authorization","Bearer "+grant);
  return previewHandler(req,agentDeps);
 };
 const put=await call("",{action:"review",id:q.id,version:1,decision:{kind:"agent",scope:"Revise the full submitted route and verify the pinned points.",cents:1990,deliveryBy:"2026-12-10T13:01:00Z"}},{op:true});
 assert.equal(put.status,200,"the quote is only a scope, not a finished report");
 const offer=await put.json();
 assert.equal(offer.offer.scope,"Revise the full submitted route and verify the pinned points.");
 const purchase={id:q.id,quoteDigest:offer.offer.digest,version:offer.version,acknowledged:true};
 assert.equal((await start(purchase)).status,503,"absent wake channel must prevent checkout");
 assert.equal((await testGatewayHandler(request("/api/travel-cards/itinerary/test-checkout",purchase),agentDeps)).status,200);
 assert.equal(outbox.size,0);
 assert.equal((await call("?view=pdf&id="+q.id)).status,409);
 stamp="2026-12-10T12:32:00Z";
 const webhook=()=>testGatewayHandler(request("/api/travel-cards/itinerary/test-webhook",paid("evt_ItiAgentWait05"),{sign:true}),agentDeps);
 networkFail=true;
 assert.equal((await webhook()).status,503);
 assert.equal((await (await call("?id="+q.id)).json()).state,"queued");
 assert.equal((await call("?view=pdf&id="+q.id)).status,409);
 networkFail=false;
 assert.equal((await webhook()).status,200);
 assert.equal(outbox.size,1);
 assert.equal((await webhook()).status,200);
 assert.equal(outbox.size,1);
 const [alert]=outbox.values();
 assert.equal(alert.id,q.id);
 assert.equal((await call("?view=operator&id="+other.id,undefined,{},alert.grant)).status,404);
 const status=await (await call("?view=operator&id="+q.id,undefined,{},alert.grant)).json();
 assert.equal(status.state,"queued");
 assert.equal(status.reportPrepared,false);
 assert.ok(status.paidAt);
 const work={id:q.id,version:status.version,eventId:status.event.id};
 assert.equal((await call("",{action:"review",...work,decision:{}},{},alert.grant)).status,403);
 assert.equal((await call("",{action:"publish",...work,draft:cases[5].decision.draft},{},alert.grant)).status,409);
 const claimed=await (await call("",{action:"claim",...work},{},alert.grant)).json();
 assert.equal(claimed.state,"claimed");
 assert.equal((await call("",{action:"claim",...work},{},alert.grant)).status,409);
 assert.equal((await call("",{action:"publish",...work,version:claimed.version},{},alert.grant)).status,422);
 const stale=structuredClone(cases[5].decision.draft);
 stale.sources[0].checkedOn="2026-12-09";
 assert.equal((await call("",{action:"publish",...work,version:claimed.version,draft:stale},{},alert.grant)).status,422);
 testState="refunded";
 assert.equal((await call("",{action:"publish",...work,version:claimed.version,draft:cases[5].decision.draft},{},alert.grant)).status,409);
 testState="paid";
 const done=await call("",{action:"publish",...work,version:claimed.version,draft:cases[5].decision.draft},{},alert.grant);
 assert.equal(done.status,200);
 assert.equal((await done.json()).state,"ready");
 assert.equal((await call("?view=pdf&id="+q.id,undefined,{which:outsider})).status,404);
 assert.equal((await call("?view=pdf&id="+q.id)).status,200);
 stamp="2026-12-10T13:01:00Z";
 assert.equal((await call("?view=operator&id="+q.id,undefined,{},alert.grant)).status,404);
});
