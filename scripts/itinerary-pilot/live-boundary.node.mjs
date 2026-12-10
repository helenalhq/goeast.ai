import assert from "node:assert/strict";
import {test} from "node:test";
import * as gateway from "../../lib/itinerary-preview/creem-test.mjs";

test("production adapter and payment modes are isolated",()=>{
 assert.equal(typeof gateway.createLiveAdapter,"function");
 const create=gateway.createLiveAdapter;
 const opts={enabled:true,product:"prod_DedicatedLiveItineraryFixture",apiKey:"creem_live_synthetic_local_only",secret:"synthetic-local-secret-for-webhook-only"};
 const a=create(opts);
 assert.equal(a.origin,"https://www.goeast.ai");
 assert.equal(a.mode,"prod");
 assert.equal(a.workMode,"creem_live");
 assert.equal(create({...opts,apiKey:"creem_test_synthetic_local_only"}),null);
 assert.equal(create({...opts,product:"prod_4fHJRDS3Wa0pCjgnYgCWiR"}),null);
 assert.equal(create({...opts,product:"prod_5eQkM3omCtmI6d6yCICIcs"}),null);
});

import {createHmac} from "node:crypto";
import {readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";
import {itineraryLivePoolOptions,itineraryLiveSettings} from "../../lib/itinerary-preview/live-settings.mjs";
import {previewHandler} from "../../lib/itinerary-preview/handler.mjs";
import {createLiveNotice} from "../../lib/itinerary-preview/agent-notice.mjs";
import {cases} from "./fixtures.mjs";

const main="https://www.goeast.ai",basePath="/api/travel-cards/itinerary";
const operator="1".repeat(64),product="prod_DedicatedItinerary999",secret="production-isolated-local-fixture-only";
const key="creem_live_synthetic_local_only";
const env={VERCEL_ENV:"production",VERCEL_GIT_COMMIT_REF:"main",NEXT_PUBLIC_SUPABASE_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co",
 ITINERARY_LIVE_CREEM_PRODUCT:product,ITINERARY_LIVE_CREEM_KEY:key,ITINERARY_LIVE_WEBHOOK_SECRET:secret,ITINERARY_LIVE_OPERATOR_TOKEN:operator};
test("production can be deployed with checkout closed and rejects other products, origins, and databases",()=>{
 const cfg=itineraryLiveSettings(main,env);
 assert.equal(cfg.open,false);
 assert.equal(cfg.adapter.product,product);
 assert.equal(itineraryLiveSettings(main,{...env,ITINERARY_LIVE_OPEN:"yes"}).open,true);
 assert.equal(itineraryLiveSettings("https://preview.goeast.ai",env),null);
 assert.equal(itineraryLiveSettings(main,{...env,VERCEL_GIT_COMMIT_REF:"develop"}),null);
 assert.equal(itineraryLiveSettings(main,{...env,VERCEL_ENV:"preview"}),null);
 assert.equal(itineraryLiveSettings(main,{...env,HOTEL_LIVE_CREEM_PRODUCT:product}),null);
 assert.equal(itineraryLiveSettings(main,{...env,NEXT_PUBLIC_SUPABASE_URL:"https://prmwojrejszfdmoqebxb.supabase.co"}),null);
 assert.equal(itineraryLivePoolOptions("postgresql://goeast_itinerary_preview_runtime.prmwojrejszfdmoqebxb:x@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres"),null);
 assert.equal(itineraryLivePoolOptions("postgresql://goeast_itinerary_live_runtime.vdmpcrgpvjeuozbalbpt:x@aws-0-ap-northeast-1.pooler.supabase.com:6543/postgres").user,
  "goeast_itinerary_live_runtime.vdmpcrgpvjeuozbalbpt");
});

test("production-shaped intake through authorized quote, payment and PDF; disputed/refunded orders cannot download",async(t)=>{
 const p=new PGlite();t.after(()=>p.close());
 await p.exec("create role anon; create role authenticated; create role goeast_itinerary_live_runtime login; create schema travel_cards; create table travel_cards.hotel_requests(id uuid); create table travel_cards.hotel_payments(id uuid);");
 const migration=await readFile(new URL("../../supabase/itinerary/install-live-candidate.sql",import.meta.url),"utf8");
 await p.exec(migration);
 const policy=(await p.query("select has_table_privilege('anon','itinerary_live.requests','select') anon,has_table_privilege('goeast_itinerary_live_runtime','travel_cards.hotel_requests','select') hotel,has_table_privilege('goeast_itinerary_live_runtime','itinerary_live.requests','select') itinerary")).rows[0];
 assert.deepEqual(policy,{anon:false,hotel:false,itinerary:true});
 await p.exec("set role goeast_itinerary_live_runtime");
 const db=()=>({query:(sql,args)=>p.query(sql.replaceAll("itinerary_preview.requests","itinerary_live.requests"),args)});
 const owner="5fbc0ebc-0000-4000-8000-000000000001",foreign="5fbc0ebc-0000-4000-8000-000000000002";
 const check="ch_IndependentLiveFixture91", order="ord_IndependentLiveFixture91", tx="tran_IndependentLiveFixture91";
 let now="2026-12-10T12:00:00Z", transactionState="paid", outage=false, checkoutSeed, created=0;
 const fetcher=async(url,init)=>{
  const u=new URL(url);
  assert.equal(u.origin,"https://api.creem.io");
  assert.equal(init.headers["x-api-key"],key);
  if(u.pathname==="/v1/products")return Response.json({id:product,mode:"prod",name:"GoEast China Itinerary Review",billing_type:"onetime",price:1990,currency:"USD",status:"active"});
  if(u.pathname==="/v1/checkouts"&&init.method==="POST"){
   checkoutSeed=JSON.parse(init.body);created++;
   return Response.json({id:check,status:"pending",mode:"prod",product,request_id:checkoutSeed.request_id,
    success_url:checkoutSeed.success_url,metadata:checkoutSeed.metadata,checkout_url:"https://checkout.creem.io/"+check});
  }
  if(outage)throw Error("Synthetic outage");
  if(u.pathname==="/v1/checkouts")return Response.json({id:check,status:"completed",mode:"prod",product,request_id:checkoutSeed.request_id,
   metadata:checkoutSeed.metadata,order:{id:order,status:"paid",mode:"prod",type:"onetime",product,transaction:tx,amount:1990,currency:"USD"}});
  if(u.pathname==="/v1/transactions")return Response.json({id:tx,order,mode:"prod",type:"payment",status:transactionState,amount:1990,amount_paid:1990,
   refunded_amount:transactionState==="partially_refunded"?500:transactionState==="refunded"?1990:0,currency:"USD",created_at:"2026-12-10T12:03:00Z"});
  throw Error("Unexpected provider route");
 };
 const captured=new Map(),callbacks=[];
 const notify=createLiveNotice({key:"re_synthetic_fixture_only",fetcher:async(u,r)=>{
  assert.equal(u,"https://api.resend.com/emails");
  const item=JSON.parse(r.body);
  assert.deepEqual(item.to,["pcliu.fd@gmail.com"]);
  assert.ok(!item.text.includes("Shanghai"),"No trip details in internal mail");
  captured.set(r.headers["Idempotency-Key"],item);
  return Response.json({id:"fixture-"+captured.size});
 }});
 const adapter=gateway.createLiveAdapter({enabled:true,product,secret,apiKey:key,fetcher});
 const ctx={origin:main,now:()=>now,buyer:async r=>r.headers.get("x-owner-fixture"),db,adapter,notify,operatorToken:operator,schedule:f=>callbacks.push(f)};
 const req=(tail,body,{token,used=owner,sign}={})=>{
  const raw=body===undefined?undefined:JSON.stringify(body);
  const headers={origin:main,"content-type":"application/json","x-owner-fixture":used};
  if(token)headers.authorization="Bearer "+token;
  if(sign)headers["creem-signature"]=createHmac("sha256",secret).update(raw).digest("hex");
  return new Request(main+basePath+tail,{method:raw===undefined?"GET":"POST",headers,body:raw});
 };
 const submit={action:"submit",brief:cases[5].brief};
 assert.equal((await previewHandler(req("",submit),{...ctx,intakeOpen:false})).status,503);
 assert.equal(captured.size,0);
 const a=await (await previewHandler(req("",submit),ctx)).json();
 const other=await (await previewHandler(req("",submit),ctx)).json();
 await callbacks.shift()();
 const intake=[...captured.values()][0];
 const quoteGrant=/Internal review grant: (iq1\.[a-f0-9]{64})\./.exec(intake.text)[1];
 assert.equal((await previewHandler(req("?view=operator&id="+other.id,undefined,{token:quoteGrant}),ctx)).status,404);
 assert.equal((await previewHandler(req("?view=queue",undefined,{token:quoteGrant}),ctx)).status,403);
 const q=await (await previewHandler(req("",{action:"review",id:a.id,version:1,decision:{kind:"agent",cents:1990,scope:"Review the full trip after payment.",deliveryBy:"2026-12-10T12:30:00Z"}},{token:quoteGrant}),ctx)).json();
 assert.equal(q.state,"quote_ready");
 const x={id:a.id,version:q.version,quoteDigest:q.offer.digest,acknowledged:true};
 assert.equal((await gateway.testGatewayHandler(req("/test-checkout",x),ctx)).status,404);
 assert.equal((await gateway.testGatewayHandler(req("/checkout",x),{...ctx,intakeOpen:false})).status,503);
 assert.equal(created,0);
 assert.equal((await gateway.testGatewayHandler(req("/checkout",x,{used:foreign}),ctx)).status,404);
 const checked=await (await gateway.testGatewayHandler(req("/checkout",x),ctx)).json();
 assert.equal(checked.mode,"creem_live");
 assert.equal(created,1);
 const e={id:"evt_IndependentLiveFixture91",eventType:"checkout.completed",object:{id:check,status:"completed",mode:"prod",product,
  metadata:checkoutSeed.metadata,request_id:a.id,order:{id:order,transaction:tx}}};
 now="2026-12-10T12:04:00Z";
 assert.equal((await gateway.testGatewayHandler(req("/webhook",e),ctx)).status,401);
 // Disabling new sales must not discard already authorized, valid purchases.
 for(let i=0;i<2;i++)assert.equal((await gateway.testGatewayHandler(req("/webhook",e,{sign:true}),{...ctx,intakeOpen:false})).status,200);
 assert.equal(captured.size,2);
 const paid=[...captured.values()][1];
 const grant=/Order grant: (li1\.[a-f0-9]{64})\./.exec(paid.text)[1];
 const s=await (await previewHandler(req("?view=operator&id="+a.id,undefined,{token:grant}),ctx)).json();
 assert.equal(s.state,"queued");
 assert.equal(s.reportPrepared,false);
 assert.equal((await previewHandler(req("",{action:"claim",id:a.id,version:s.version,eventId:s.event.id},{token:quoteGrant}),ctx)).status,403);
 const claimed=await (await previewHandler(req("",{action:"claim",id:a.id,version:s.version,eventId:s.event.id},{token:grant}),ctx)).json();
 const report=await (await previewHandler(req("",{action:"publish",id:a.id,version:claimed.version,eventId:s.event.id,draft:cases[5].decision.draft},{token:grant}),ctx)).json();
 assert.equal(report.state,"ready");
 const pdf=await previewHandler(req("?view=pdf&id="+a.id),ctx);
 assert.equal(pdf.status,200);
 assert.equal(Buffer.from(await pdf.arrayBuffer()).subarray(0,5).toString(),"%PDF-");
 assert.equal((await previewHandler(req("?view=pdf&id="+a.id,undefined,{used:foreign}),ctx)).status,404);
 const refund={eventType:"refund.created",object:{mode:"prod",transaction:{id:tx,mode:"prod",order}}};
 assert.equal((await gateway.testGatewayHandler(req("/webhook",refund,{sign:true}),ctx)).status,200);
 assert.equal((await (await previewHandler(req("?id="+a.id),ctx)).json()).state,"payment_review");
 transactionState="refunded";
 assert.equal((await (await previewHandler(req("?id="+a.id),ctx)).json()).state,"payment_refunded");
 assert.equal((await previewHandler(req("?view=pdf&id="+a.id),ctx)).status,409);
 outage=true;
 assert.equal((await (await previewHandler(req("?id="+a.id),ctx)).json()).state,"payment_review");
 assert.equal((await previewHandler(req("?view=pdf&id="+a.id),ctx)).status,409);
 assert.equal(captured.size,2);
});
