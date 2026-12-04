import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {afterAll,beforeAll,expect,it} from "vitest";
import {sql} from "../arrival-order-sql.mjs";
import {liveAutomaticCheckoutStore} from "../arrival-live-checkout.mjs";
import {liveAutomaticQuoteStore} from "../arrival-live-quote-store.mjs";
import {PDFDocument} from "pdf-lib";
import {liveAutomaticDeliveryStore} from "../arrival-live-automatic-store.mjs";
import {buildLiveDeliveryBinding,runLiveAutomaticDelivery} from "../arrival-live-automatic-worker.mjs";
import {renderLiveArrivalReport} from "../arrival-live-report-renderer.mjs";
const db=new PGlite();
const buyer="10000000-0000-4000-8000-000000000001";
const worker="10000000-0000-4000-8000-000000000002";
const id=(n:number)=>"20000000-0000-4000-8000-"+String(n).padStart(12,"0");
const offer="prod_approved_official";
const load=(name:string)=>readFileSync("supabase/arrival-orders/"+name,"utf8");
const rows=async (s:string,args:unknown[]=[]) => (await db.query(s,args)).rows;
beforeAll(async()=>{
  await db.exec("create role anon; create role authenticated; create role service_role; create role goeast_arrival_orders_runtime; create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,banned_until timestamptz,deleted_at timestamptz);");
  for(const f of ["install.sql","notice-retry.sql","buyer-quote-notice.sql","five-city-airports.sql","live-automatic-delivery.sql","notify-held-automatic-payment.sql"])await db.exec(load(f));
  await rows("insert into auth.users(id,email,email_confirmed_at) values($1,'buyer@example.org',now())",[buyer]);
},15000);
afterAll(async()=>await db.close());
async function paid(n:number, product=offer, bound=true, delivery?:object){
  await rows(`insert into arrival_orders.orders(id,owner_id,trip,product,subtotal,currency,terms_version,state,verified,quote_expires,due_at,checkout_started_at,checkout_id,checkout_url,provider_order,transaction_id,paid_at,gross)
  values($1,$2,'{"airport":"CAN","date":"2026-12-05","flight":"SQ850","hotel":"Hotel","preferences":[]}', $3,1290,'USD','arrival-terms-v1','quoted',$4,
  now()+interval '2 minutes',now()+interval '30 minutes',now()-interval '1 minute',$5,'https://example.org',$6,$7,now(),1290)`,
  [id(n),buyer,product,JSON.stringify({hotel:"Hotel",terminal:"T2",localTime:"12:10",...(bound?{automaticDelivery:delivery??{version:1,evidenceDigest:"a".repeat(64)}}:{})}),"ch_"+n,"ord_"+n,"tran_"+n]);
  await rows("update arrival_orders.orders set state='paid' where id=$1",[id(n)]);
}
const claim=()=>rows("select order_id,lease from arrival_orders.claim_live_automatic_delivery()");
const finish=(order:number,lease:string)=>rows("select arrival_orders.finish_live_automatic_delivery($1,$2,$3,$4,$5,$6) as done",
  [id(order),lease,JSON.stringify({automatic:true,evidenceDigest:"a".repeat(64)}),Buffer.from("%PDF-test"),Buffer.from("89504e470d0a1a0aabcd","hex"),worker]);
async function refund(n:number){
  await rows(sql.block,["tran_"+n,"evt_"+n,"refund.created"]);
  await rows(sql.revoke,["tran_"+n]);
}
it("is dormant by default, excludes old and unbound orders, and cannot be used by browser roles",async()=>{
  await paid(1);
  expect(await claim()).toEqual([]);
  await rows("insert into arrival_orders.live_automatic_offer(product) values($1)",[offer]);
  await paid(2,"prod_CQaW8e0RVmSiDN67vbxh6");
  await paid(3,offer,false);
  expect(await claim()).toEqual([]);
  await db.exec("grant usage on schema arrival_orders to authenticated; set role authenticated");
  await expect(claim()).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
});
it("leases, atomically publishes a bound receipt once, notifies only the verified owner, and revokes on refund",async()=>{
  await paid(4);
  const [job]=await claim() as {order_id:string;lease:string}[];
  expect(job.order_id).toBe(id(4));
  expect(await claim()).toEqual([]);
  expect(await finish(4,id(9))).toEqual([{done:false}]);
  expect(await finish(4,job.lease)).toEqual([{done:true}]);
  expect(await finish(4,job.lease)).toEqual([{done:false}]);
  expect(await rows(sql.report,[id(4),buyer])).toHaveLength(1);
  expect(await rows(sql.report,[id(4),worker])).toEqual([]);
  const [notice]=await rows(sql.claimNotice,[id(4),"buyer_ready"]) as {attempts:number}[];
  expect(await rows("select arrival_orders.claimed_ready_recipient($1,$2) as email",[id(4),notice.attempts])).toEqual([{email:"buyer@example.org"}]);
  await refund(4);
  expect(await rows(sql.report,[id(4),buyer])).toEqual([]);
  expect(await rows("select arrival_orders.claimed_ready_recipient($1,$2) as email",[id(4),notice.attempts])).toEqual([{email:null}]);
});
it("will not publish if refunded while rendering; expired leases can be recovered",async()=>{
  await paid(5);
  const [first]=await claim() as {lease:string}[];
  await rows("update arrival_orders.live_automatic_jobs set lease_until=now()-interval '1 second' where order_id=$1",[id(5)]);
  const [second]=await claim() as {lease:string}[];
  expect(second.lease).not.toBe(first.lease);
  expect(await finish(5,first.lease)).toEqual([{done:false}]);
  await refund(5);
  expect(await finish(5,second.lease)).toEqual([{done:false}]);
  expect(await rows(sql.report,[id(5),buyer])).toEqual([]);
});

it("runs the actual renderer against a paid, sealed order, and the original download query serves its private files",async()=>{
  const now=new Date(), expiry=new Date(+now+600_000).toISOString(), date="2026-12-05";
  const e={airport:"CAN",terminal:"T2",branch:"acceptance-hotel",routeId:"acceptance-taxi",
    cnAddress:"广东省广州市花都区迎宾大道189号",hotelUrl:"https://example.test/hotel",evidenceUrl:"https://example.test/taxi",
    validFrom:date,validUntil:date,reviewedAt:new Date(+now-120_000).toISOString(),expiresAt:"2031-01-01T00:00:00Z",
    exitFrom:"08:00",exitBefore:"18:00",report:{font:"noto-guhgh",hotelName:"Hotel",hotelPhone:"+86 20 0000 0000",
      cnName:"广州花都皇冠假日酒店",steps:["Follow the taxi signs from T2","Ask staff for the official pickup","Show your driver the address card"]}};
  const registry={version:"acceptance-registry",entries:[e]};
  const evidence={airport:"CAN",terminal:"T2",date,flight:"SQ850",branch:e.branch,routeId:e.routeId,
    cnAddress:e.cnAddress,hotelSource:e.hotelUrl,transportSource:e.evidenceUrl,registryVersion:registry.version,
    localTime:"12:10",expectedExitLocal:date+"T13:40",flightSource:"https://example.test/flight",
    flightCheckedAt:new Date(+now-60_000).toISOString(),expiresAt:expiry};
  await paid(6,offer,true,buildLiveDeliveryBinding(evidence,registry));
  const store=liveAutomaticDeliveryStore(async (fn:(c:PGlite)=>Promise<any>)=>fn(db),worker);
  expect(await runLiveAutomaticDelivery({...store,render:renderLiveArrivalReport,registry})).toBe("ready");
  const [result]=await rows(sql.report,[id(6),buyer]) as {pdf:Uint8Array;png:Uint8Array}[];
  expect((await PDFDocument.load(result.pdf)).getPageCount()).toBe(1);
  expect(Buffer.from(result.png).readUInt32BE(16)).toBe(1100);
  expect(await rows("select stage from arrival_orders.notices where order_id=$1",[id(6)])).toEqual([{stage:"buyer_ready"}]);
  await refund(6);
  expect(await rows(sql.report,[id(6),buyer])).toEqual([]);
});

it("stores only the approved product under the authenticated owner's idempotency key",async()=>{
  const create=liveAutomaticQuoteStore(async (fn:(c:PGlite)=>Promise<any>)=>fn(db));
  const trip={airport:"CAN",date:"2030-08-01",flight:"SQ850",hotel:"Exact hotel",preferences:[]};
  const verified={hotel:"Exact hotel",terminal:"T2",localTime:"12:10",automaticDelivery:{version:1,evidenceDigest:"a".repeat(64),
    evidence:{airport:"CAN",date:trip.date,flight:"SQ850",terminal:"T2",localTime:"12:10"}}};
  const q={owner:worker,attempt:id(15),trip,verified,quoteExpires:new Date(Date.now()+150_000).toISOString(),
    dueAt:new Date(Date.now()+400_000).toISOString()};
  const result=await create(q);
  expect(result).toMatchObject({state:"quoted"});
  expect(await create(q)).toEqual(result);
  expect(await create({...q,trip:{...trip,hotel:"Different branch"}})).toBeNull();
  expect(await create({...q,attempt:id(16),verified:{...verified,terminal:"T3"}})).toBeNull();
  expect(await rows("select product,currency,state,checkout_id from arrival_orders.orders where id=$1",[result.id]))
    .toEqual([{product:offer,currency:"USD",state:"quoted",checkout_id:null}]);
  const checkout=liveAutomaticCheckoutStore(async (fn:(c:PGlite)=>Promise<any>)=>fn(db));
  const url="https://checkout.creem.io/ch_local_store";
  expect(await checkout.reserve(buyer,result.id)).toBeNull();
  expect(await checkout.reserve(worker,result.id)).toMatchObject({id:result.id,product:offer,checkout_pending:false,checkout_id:null});
  expect(await checkout.reserve(worker,result.id)).toMatchObject({checkout_pending:true});
  expect(await checkout.bind(buyer,result.id,"ch_local_store",url)).toBe(false);
  expect(await checkout.bind(worker,result.id,"ch_local_store","https://example.test/checkout")).toBe(false);
  expect(await checkout.bind(worker,result.id,"ch_local_store",url)).toBe(true);
  expect(await checkout.reserve(worker,result.id)).toMatchObject({checkout_pending:false,checkout_url:url});
  await rows("update arrival_orders.orders set quote_expires=now()-interval '1 second' where id=$1",[result.id]);
  expect(await checkout.reserve(worker,result.id)).toBeNull();
});

it("moves an expired paid job into the existing review queue while retaining its refundable transaction",async()=>{
  await paid(7);
  await rows("update arrival_orders.orders set quote_expires=now()-interval '2 seconds',due_at=now()-interval '1 second' where id=$1",[id(7)]);
  expect(await rows("select arrival_orders.sweep_expired_live_automatic_delivery() as swept")).toEqual([{swept:1}]);
  expect(await rows("select arrival_orders.sweep_expired_live_automatic_delivery() as swept")).toEqual([{swept:0}]);
  expect(await rows("select state,transaction_id from arrival_orders.orders where id=$1",[id(7)])).toEqual([{state:"held",transaction_id:"tran_7"}]);
  expect(await rows(sql.report,[id(7),buyer])).toEqual([]);
  expect(await rows(sql.listHeldPaymentNotices)).toEqual([{order_id:id(7)}]);
  await refund(7);
  expect(await rows("select state from arrival_orders.orders where id=$1",[id(7)])).toEqual([{state:"revoked"}]);
  expect(await rows(sql.listHeldPaymentNotices)).toEqual([]);
  expect(await rows(sql.claimNotice,[id(7),"paid_held"])).toEqual([]);
});

it("defaults to zero flight calls and atomically spends only an explicitly assigned production allowance",async()=>{
  const take=async()=>rows("select arrival_orders.reserve_live_flightbyte() as allowed");
  expect(await take()).toEqual([{allowed:false}]);
  await rows("insert into arrival_orders.live_flightbyte_allowance(call_limit,starts_at,ends_at) values(2,now()-interval '1 minute',now()+interval '1 minute')");
  expect((await Promise.all([take(),take(),take()])).flat().filter(r=>(r as {allowed:boolean}).allowed)).toHaveLength(2);
  expect(await take()).toEqual([{allowed:false}]);
  await db.exec("grant usage on schema arrival_orders to authenticated; set role authenticated");
  await expect(take()).rejects.toThrow(/permission denied/);
  await db.exec("reset role; delete from arrival_orders.live_flightbyte_allowance");
});
