import {afterAll,beforeAll,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {createHash,createHmac,randomUUID} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";
import {PDFDocument} from "pdf-lib";
import {arrivalBuyer,arrivalWebhook,arrivalPageAccess,arrivalPublicOrderingOpen} from "../arrival-orders-runtime";
import {POST as quoteEndpoint} from "../../app/api/arrival-orders/orders/route";
import {GET as scheduledTick} from "../../app/api/internal/arrival-fulfillment/route";
import {issueLiveArrivalQuote} from "../arrival-live-quote-issuer.mjs";
import {liveAutomaticQuoteStore} from "../arrival-live-quote-store.mjs";
import {createLiveAutomaticCheckout,liveAutomaticCheckoutStore} from "../arrival-live-checkout.mjs";

const shared=vi.hoisted(()=>({db:null as unknown as PGlite,userId:""}));
vi.mock("pg",()=>({Pool:class {
  on(){}
  async connect(){return {query:(s:string,p?:unknown[])=>shared.db.query(s,p),release:()=>undefined};}
}}));
vi.mock("../supabase/server",()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:shared.userId}}})}})}));
const root="https://www.goeast.ai", product="prod_IsolatedAutomatic", legacy="prod_CQaW8e0RVmSiDN67vbxh6",
  secret="isolated-signing-secret-only-for-local-test",token="isolated-bearer-token-only-for-local-test";
const owner=randomUUID(), other=randomUUID(), actor=randomUUID();
const market="https://api.creem.io/v1/";
const date=()=>new Date(Date.now()+8*3_600_000+86_400_000).toISOString().slice(0,10);
const iso=(shift=0)=>new Date(Date.now()+shift).toISOString();
const api=(path:string)=>root+"/api/arrival-orders/"+path;
const request=(path:string,body:object)=>new Request(api(path),{method:"POST",
  headers:{origin:root,authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body)});
const webhook=(type:string,object:object)=>{const body=JSON.stringify({eventType:type,id:"evt_"+randomUUID().replaceAll("-",""),object});
  return arrivalWebhook(new Request(api("webhook"),{method:"POST",body,headers:{"creem-signature":createHmac("sha256",secret).update(body).digest("hex")}}));
};
const isolated=(f:(c:PGlite)=>Promise<any>)=>shared.db.transaction(c=>f(c as unknown as PGlite));
const suite=(name:string)=>readFileSync("supabase/arrival-orders/"+name,"utf8");

beforeAll(async()=>{
  const db=shared.db=new PGlite(), project="vdmpcrgpvjeuozbalbpt";
  await db.exec("create role anon; create role authenticated; create role service_role; create role goeast_arrival_orders_runtime; create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,banned_until timestamptz,deleted_at timestamptz);");
  for(const f of ["install.sql","notice-retry.sql","buyer-quote-notice.sql","five-city-airports.sql"])await db.exec(suite(f));
  // Reproduce upgrading the existing production function, not just a greenfield installation.
  await db.exec(suite("live-automatic-delivery.sql").replace("cutoff<=moment+interval '8 minutes'","cutoff<=moment+interval '3 minutes'"));
  await db.exec(suite("extend-live-automatic-checkout-window.sql"));
  await db.exec(suite("notify-held-automatic-payment.sql"));
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'buyer@example.test',now()),($2,'other@example.test',now())",[owner,other]);
  await db.query("insert into arrival_orders.live_automatic_offer(product,enabled_at) values($1,now()-interval '3 minutes')",[product]);
  await db.exec("set role goeast_arrival_orders_runtime");
  for(const [k,v] of Object.entries({VERCEL_ENV:"production",ARRIVAL_ORDERS_MODE:"live",ARRIVAL_ORDERS_LIVE_APPROVED:"yes",
    ARRIVAL_ORDERS_ORIGIN:root,ARRIVAL_ORDERS_PRODUCT:legacy,ARRIVAL_ORDERS_CREEM_KEY:"creem_local_fixture",
    ARRIVAL_ORDERS_CREEM_SIGNING_SECRET:secret,ARRIVAL_ORDERS_OPERATOR_ID:actor,ARRIVAL_ORDERS_OPERATOR_TOKEN:token,
    ARRIVAL_ORDERS_DB_PROJECT:project,ARRIVAL_ORDERS_DB_URL:"postgresql://goeast_arrival_orders_runtime."+project+":not-real@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres",
    ARRIVAL_ORDERS_LIVE_NOTICES:"enabled",ARRIVAL_ORDERS_LIVE_NOTICE_TO:"ops@example.test",ARRIVAL_ORDERS_LIVE_RESEND_KEY:"re_test_no_network"}))vi.stubEnv(k,v);
},15000);
afterAll(async()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();await shared.db.close();});

it("delivers an on-time payment after quote expiry, but alerts operators exactly once for a captured late payment",async()=>{
  const day=date(), hotel="Example verified hotel", checkedAt=iso(-15000);
  const route={airport:"CAN",terminal:"T2",branch:"isolated-test-hotel",routeId:"isolated-test-route",aliases:[hotel],
    validFrom:day,validUntil:day,reviewedAt:iso(-20000),expiresAt:iso(4*86_400_000),exitFrom:"09:00",exitBefore:"17:00",
    cnAddress:"广东省广州市花都区迎宾大道189号",hotelUrl:"https://example.test/hotel",evidenceUrl:"https://example.test/taxi",
    report:{font:"noto-guhgh",hotelName:hotel,cnName:"广州花都皇冠假日酒店",hotelPhone:"+86 20 00000000",
      steps:["Follow the taxi signs from T2","Check with the official taxi desk","Show your driver the Chinese address"]}};
  const registry={version:"local-integration-fixture",entries:[route]};
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_REPORT_REGISTRY",JSON.stringify(registry));
  const quote=await issueLiveArrivalQuote({airport:"CAN",date:day,flight:"SQ850",hotel,preferences:["extra_luggage"],termsAccepted:true},
    {owner,attempt:randomUUID(),registry,reserve:async()=>true,lookup:async()=>({kind:"date_specific",status:"scheduled",airport:"CAN",
      terminal:"T2",localTime:"12:10",date:day,flight:"SQ850",operatingFlight:"SQ850",origin:"SIN",
      source:{name:"isolated test data",url:"https://example.test/flight",checkedAt}}),save:liveAutomaticQuoteStore(isolated)});
  if(!("id" in quote)||!quote.id)throw Error("Issuance held: "+JSON.stringify(quote));
  const id=quote.id, checkoutId="ch_one_isolated", transactionId="tran_one_isolated",merchantId="ord_one_isolated";
  const scoped={mode:"live",origin:root,product:legacy};
  const store=liveAutomaticCheckoutStore(isolated);
  let metadata:unknown,success="";
  const merchant=vi.fn(async (payload:{product_id:string;request_id:string;success_url:string;metadata:unknown})=>{
    expect(payload.product_id).toBe(product);expect(payload.request_id).toBe(id);
    success=payload.success_url;metadata=payload.metadata;
    return {id:checkoutId,mode:"prod",product,status:"pending",request_id:id,success_url:success,
      metadata,checkout_url:"https://checkout.creem.io/"+checkoutId};
  });
  expect(await createLiveAutomaticCheckout({cfg:scoped,owner:other,orderId:id,acceptedQuote:true,...store,merchant})).toEqual({state:"closed"});
  expect(await createLiveAutomaticCheckout({cfg:scoped,owner,orderId:id,acceptedQuote:true,...store,merchant})).toMatchObject({state:"checkout"});
  expect(await createLiveAutomaticCheckout({cfg:scoped,owner,orderId:id,acceptedQuote:true,...store,merchant})).toMatchObject({state:"checkout"});
  expect(merchant).toHaveBeenCalledTimes(1);
  const checkout={id:checkoutId,mode:"prod",product,status:"completed",request_id:id,success_url:success,metadata,
    order:{id:merchantId,transaction:transactionId,product,amount:1290,currency:"USD",status:"paid",type:"onetime"}};
  const transaction={id:transactionId,mode:"prod",product,type:"payment",order:merchantId,status:"paid",amount:1290,
    amount_paid:1290,currency:"USD",created_at:iso(-4000)};
  const email:{to:string[];subject:string;text:string;key:string|null;accepted:boolean}[]=[];
  let refuseNextCompletion=true;
  vi.stubGlobal("fetch",vi.fn(async(url:string,params:RequestInit)=>{
    if(url===market+"checkouts?checkout_id="+checkoutId)return Response.json(checkout);
    if(url===market+"transactions?transaction_id="+transactionId)return Response.json(transaction);
    if(url==="https://api.resend.com/emails"){
      const msg=JSON.parse(String(params.body)), refuse=msg.subject==="Your GoEast Arrival Check is ready"&&refuseNextCompletion;
      if(refuse)refuseNextCompletion=false;
      email.push({...msg,key:new Headers(params.headers).get("Idempotency-Key"),accepted:!refuse});
      return refuse?Response.json({}, {status:503}):Response.json({id:randomUUID()});
    }
    throw Error("Unmocked external request: "+url);
  }));
  // Existing order is sealed to the old edition; new quotes use the active edition.
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_REPORT_REGISTRY",JSON.stringify({
    format:"arrival-registry-rollover-v1",active:{...registry,version:"replacement-edition"},previous:registry
  }));
  // The provider successfully collected the payment, but no webhook reaches the app.
  await shared.db.query("update arrival_orders.orders set checkout_started_at=now()-interval '2 minutes',quote_expires=now()-interval '1 second' where id=$1",[id]);
  shared.userId=owner;
  const buyer=(suffix="")=>arrivalBuyer(new Request(api("orders?id="+id+suffix)));
  expect((await (await buyer()).json()).order).toMatchObject({state:"quoted",can_checkout:false});
  expect((await buyer("&file=pdf")).status).toBe(404);
  const taskSecret="isolated-cron-secret-with-at-least-32-characters";
  const deploymentHost="go-east-cron-fixture-pclius-projects-c305da2a.vercel.app";
  const tick=(secret?:string, origin="https://"+deploymentHost)=>scheduledTick(new Request(origin+"/api/internal/arrival-fulfillment",
    {headers:secret?{authorization:"Bearer "+secret}:{}}));
  expect((await tick()).status).toBe(404);
  vi.stubEnv("CRON_SECRET",taskSecret);
  vi.stubEnv("VERCEL_URL",deploymentHost);
  expect((await tick("invalid")).status).toBe(404);
  expect((await tick(taskSecret,"https://another-project.vercel.app")).status).toBe(404);
  expect((await tick(taskSecret,"http://"+deploymentHost)).status).toBe(404);
  vi.stubEnv("VERCEL_ENV","preview");
  expect((await tick(taskSecret)).status).toBe(404);
  vi.stubEnv("VERCEL_ENV","production");
  const firstTick=await tick(taskSecret);
  expect(firstTick.status).toBe(503);
  expect(await firstTick.json()).toMatchObject({paymentRecovered:1,ready:1,notificationsAttempted:1,notificationsAccepted:0,expired:0,healthy:false});
  // A delayed duplicate callback must not republish the order.
  expect((await webhook("checkout.completed",checkout)).status).toBe(200);
  expect(await (await tick(taskSecret)).json()).toMatchObject({ready:0,notificationsAccepted:1,expired:0,healthy:true});
  expect(await (await tick(taskSecret)).json()).toMatchObject({ready:0,notificationsAccepted:0,expired:0,healthy:true});
  const pdf=await buyer("&file=pdf"), png=await buyer("&file=png");
  expect(pdf.headers.get("content-type")).toBe("application/pdf");
  expect((await PDFDocument.load(await pdf.arrayBuffer())).getPageCount()).toBe(1);
  expect(png.headers.get("content-type")).toBe("image/png");
  expect(Buffer.from(await png.arrayBuffer()).readUInt32BE(16)).toBe(1100);
  shared.userId=other;expect((await buyer("&file=pdf")).status).toBe(404);shared.userId=owner;
  const ready=email.filter(x=>x.subject==="Your GoEast Arrival Check is ready");
  expect(ready).toHaveLength(2);
  expect(ready.filter(x=>x.accepted)).toHaveLength(1);
  expect(ready.map(x=>x.key)).toEqual(["arrival-orders-live-buyer_ready-"+id,"arrival-orders-live-buyer_ready-"+id]);
  expect(ready[1].to).toEqual(["buyer@example.test"]);
  expect(ready[1].text).toContain("/order?id="+id);
  expect(ready[1].text).not.toContain(hotel);
  expect((await webhook("refund.created",{mode:"prod",transaction:{id:transactionId}})).status).toBe(200);
  expect((await buyer("&file=pdf")).status).toBe(404);expect((await buyer("&file=png")).status).toBe(404);
  expect((await (await buyer()).json()).order).toMatchObject({state:"revoked",can_checkout:false});

  const lateQuote=await issueLiveArrivalQuote({airport:"CAN",date:day,flight:"SQ850",hotel,preferences:[],termsAccepted:true},
    {owner,attempt:randomUUID(),registry,reserve:async()=>true,lookup:async()=>({kind:"date_specific",status:"scheduled",airport:"CAN",
      terminal:"T2",localTime:"12:10",date:day,flight:"SQ850",operatingFlight:"SQ850",origin:"SIN",
      source:{name:"isolated test data",url:"https://example.test/flight",checkedAt:iso()}}),save:liveAutomaticQuoteStore(isolated)});
  if(!("id" in lateQuote)||!lateQuote.id)throw Error("Late fixture quote was not issued");
  const lateId=lateQuote.id, lateCheckoutId="ch_late_isolated", lateTxnId="tran_late_isolated", lateMerchantId="ord_late_isolated";
  const lateMerchant=async (p:{request_id:string;success_url:string;metadata:unknown})=>{
    success=p.success_url;metadata=p.metadata;
    return {id:lateCheckoutId,mode:"prod",product,status:"pending",request_id:p.request_id,success_url:success,
      metadata,checkout_url:"https://checkout.creem.io/"+lateCheckoutId};
  };
  expect(await createLiveAutomaticCheckout({cfg:scoped,owner,orderId:lateId,acceptedQuote:true,...store,merchant:lateMerchant}))
    .toMatchObject({state:"checkout"});
  await shared.db.query("update arrival_orders.orders set quote_expires=now()-interval '1 second' where id=$1",[lateId]);
  const lateCheckout={...checkout,id:lateCheckoutId,request_id:lateId,metadata,success_url:success,
    order:{...checkout.order,id:lateMerchantId,transaction:lateTxnId}};
  const lateTx={...transaction,id:lateTxnId,order:lateMerchantId,created_at:iso(100)};
  const ops:{to:string[];subject:string;text:string;key:string|null}[]=[];
  let firstHeldNoticeFails=true;
  vi.stubGlobal("fetch",vi.fn(async(url:string,params:RequestInit)=>{
    if(url===market+"checkouts?checkout_id="+lateCheckoutId)return Response.json(lateCheckout);
    if(url===market+"transactions?transaction_id="+lateTxnId)return Response.json(lateTx);
    if(url==="https://api.resend.com/emails"){
      const msg=JSON.parse(String(params.body));
      ops.push({...msg,key:new Headers(params.headers).get("Idempotency-Key")});
      if(firstHeldNoticeFails){firstHeldNoticeFails=false;return Response.json({}, {status:503});}
      return Response.json({id:randomUUID()});
    }
    throw Error("Unmocked external request: "+url);
  }));
  for(let i=0;i<2;i++)expect((await webhook("checkout.completed",lateCheckout)).status).toBe(200);
  const held=await shared.db.query("select state,transaction_id,paid_at is not null as captured from arrival_orders.orders where id=$1",[lateId]);
  expect(held.rows).toEqual([{state:"held",transaction_id:lateTxnId,captured:true}]);
  expect((await shared.db.query("select stage from arrival_orders.notices where order_id=$1",[lateId])).rows).toEqual([{stage:"paid_held"}]);
  expect((await arrivalBuyer(new Request(api("orders?id="+lateId+"&file=pdf")))).status).toBe(404);
  expect(await (await tick(taskSecret)).json()).toMatchObject({ready:0,heldPaymentNotificationsAttempted:1,heldPaymentNotificationsAccepted:0});
  expect(await (await tick(taskSecret)).json()).toMatchObject({ready:0,heldPaymentNotificationsAttempted:1,heldPaymentNotificationsAccepted:1});
  expect(await (await tick(taskSecret)).json()).toMatchObject({ready:0,heldPaymentNotificationsAttempted:0,heldPaymentNotificationsAccepted:0});
  expect(ops).toHaveLength(2);
  expect(ops[0]).toEqual(ops[1]);
  expect(ops[0].to).toEqual(["ops@example.test"]);
  expect(ops[0].subject).toContain("Payment needs review");
  expect(ops[0].text).toContain("Do not request a second payment");
  expect(ops[0].text).not.toContain(hotel);
},25000);

it("does not offer public quotes or checkout if the production registry or recent worker is unverified",async()=>{
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_REPORT_REGISTRY","");
  const deny=vi.fn(async()=>{throw Error("No provider traffic for closed intake");});vi.stubGlobal("fetch",deny);
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_INTAKE","yes");
  vi.stubEnv("ARRIVAL_LIVE_FLIGHT_SOURCE","flightbyte");
  vi.stubEnv("ARRIVAL_LIVE_FLIGHTBYTE_KEY","test-unverified-key-only");
  shared.userId=owner;
  expect(await arrivalPageAccess("www.goeast.ai")).toMatchObject({intakeOpen:false,buyer:owner});
  expect((await arrivalBuyer(request("orders?action=checkout",{id:randomUUID(),acceptedQuote:true}))).status).toBe(503);
  expect((await arrivalBuyer(request("orders",{id:randomUUID()}))).status).toBe(503);
  expect((await arrivalBuyer(new Request(api("orders")))).status).toBe(200);
  expect(deny).not.toHaveBeenCalled();
  const ready=await shared.db.query("select * from arrival_orders.live_automatic_release_readiness()");
  expect(ready.rows).toEqual([{offer_ready:true,quota_ready:false,worker_ready:true}]);
});

it("quotes a day +4 trip through the real endpoint and delivers while an unrelated city has stale routes",async()=>{
  const day=new Date(Date.parse(date())+3*86_400_000).toISOString().slice(0,10),hotel="Public routing fixture";
  const makeRoute=(airport:string,terminal:string)=>({airport,terminal,branch:"isolated-"+airport,routeId:"route-"+airport,aliases:[hotel],
    // The fixture's eligibility ends with its local route window, not 96
    // hours from when the test runs (which can be before this arrival).
    validFrom:day,validUntil:day,reviewedAt:iso(-6000),expiresAt:new Date(day+"T17:00:00+08:00").toISOString(),exitFrom:"09:00",exitBefore:"17:00",
    cnAddress:"广东省广州市花都区迎宾大道189号",hotelUrl:"https://example.test/hotel",evidenceUrl:"https://example.test/taxi",
    report:{font:"noto-guhgh",hotelName:hotel,cnName:"广州花都皇冠假日酒店",hotelPhone:"+86 20 00000000",
      steps:["Follow the taxi signs","Check with the official taxi desk","Show your driver the Chinese address"]}});
  const expired={...makeRoute("PVG","T2"),reviewedAt:iso(-120_000),expiresAt:iso(-60_000)};
  const active={version:"isolated-routing-next",entries:[makeRoute("CAN","T2"),expired]};
  // The fallback contains no matching hotel and cannot produce this quote.
  const previous={version:"isolated-routing-previous",entries:[{...makeRoute("CAN","T2"),aliases:["Different hotel"]}]};
  const raw=JSON.stringify({format:"arrival-registry-rollover-v1",active,previous});
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_REPORT_REGISTRY",raw);
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_INTAKE","yes");vi.stubEnv("ARRIVAL_LIVE_FLIGHT_SOURCE","flightbyte");
  vi.stubEnv("ARRIVAL_LIVE_FLIGHTBYTE_KEY","test-unverified-key-only");
  await shared.db.exec("reset role; insert into arrival_orders.live_flightbyte_allowance(call_limit,calls_used,starts_at,ends_at) values(20,20,now()-interval '2 minutes',now()-interval '1 minute'); set role goeast_arrival_orders_runtime");
  shared.userId=owner;
  // A loaded registry with the wrong worker digest must still be closed.
  expect(await arrivalPublicOrderingOpen("www.goeast.ai")).toBe(false);
  await shared.db.query("select arrival_orders.observe_live_automatic_worker($1)",[createHash("sha256").update(raw).digest("hex")]);
  const calls={flight:0,checkout:0};
  let paidCheckout:Record<string,unknown>={};
  vi.stubGlobal("fetch",vi.fn(async(input:RequestInfo|URL,opts:RequestInit)=>{
    const url=new URL(String(input));
    if(url.origin==="https://api.flightbyte.dev"){
      calls.flight++;
      if(url.pathname.includes("/851/")||!url.pathname.endsWith("/"+day))return new Response(null,{status:404});
      return Response.json({flightKey:"SQ850:"+day+"@SIN-CAN",carrier:{iata:"SQ"},alternates:[],fetchedAt:iso(),
        departure:{airport:{iata:"SIN"}},arrival:{airport:{iata:"CAN"},terminal:"2",times:{scheduledGate:{utc:day+"T04:10:00Z"}}},
        status:{phase:"scheduled",cancelled:false,diverted:false}});
    }
    if(url.href===market+"checkouts"&&opts.method==="POST"){
      calls.checkout++;
      const p=JSON.parse(String(opts.body));
      expect(p.product_id).toBe(product);expect(p.metadata.offer_id).toBe("china_arrival_auto_v1");
      paidCheckout={id:"ch_routing_fixture",product,mode:"prod",status:"completed",metadata:p.metadata,request_id:p.request_id,
        success_url:p.success_url,order:{id:"ord_routing_fixture",transaction:"tran_routing_fixture",product,
          amount:1290,currency:"USD",status:"paid",type:"onetime"}};
      return Response.json({id:"ch_routing_fixture",product,mode:"prod",status:"pending",metadata:p.metadata,request_id:p.request_id,
        success_url:p.success_url,checkout_url:"https://checkout.creem.io/ch_routing_fixture"});
    }
    if(url.href===market+"checkouts?checkout_id=ch_routing_fixture")return Response.json(paidCheckout);
    if(url.href===market+"transactions?transaction_id=tran_routing_fixture")return Response.json({
      id:"tran_routing_fixture",mode:"prod",product,type:"payment",order:"ord_routing_fixture",status:"paid",
      amount:1290,amount_paid:1290,currency:"USD",created_at:iso()});
    if(url.href==="https://api.resend.com/emails")return Response.json({id:randomUUID()});
    throw Error("Unexpected request: "+url);
  }));
  expect(await arrivalPageAccess("www.goeast.ai")).toMatchObject({intakeOpen:true,fiveCity:true});
  expect(await arrivalPublicOrderingOpen("www.goeast.ai")).toBe(true);
  const stale=await quoteEndpoint(new Request(api("orders"),{method:"POST",
    headers:{origin:root,"content-type":"application/json","idempotency-key":randomUUID()},
    body:JSON.stringify({airport:"PVG",date:day,flight:"SQ850",hotel,preferences:[],termsAccepted:true})}));
  expect(stale.status).toBe(422);
  expect((await stale.json()).error).toContain("No payment was taken");
  expect(calls).toEqual({flight:0,checkout:0});
  shared.userId=other;
  const missing=await quoteEndpoint(new Request(api("orders"),{method:"POST",
    headers:{origin:root,"content-type":"application/json","idempotency-key":randomUUID()},
    body:JSON.stringify({airport:"CAN",date:day,flight:"SQ851",hotel,preferences:[],termsAccepted:true})}));
  expect(missing.status).toBe(422);
  expect((await missing.json()).error).toContain("No payment was taken");
  expect(calls).toEqual({flight:2,checkout:0});
  shared.userId=owner;
  const q=await quoteEndpoint(new Request(api("orders"),{method:"POST",
    headers:{origin:root,"content-type":"application/json","idempotency-key":randomUUID()},
    body:JSON.stringify({airport:"CAN",date:day,flight:"SQ850",hotel,preferences:[],termsAccepted:true})}));
  expect(q.status).toBe(201);
  expect((await shared.db.query("select quota_ready from arrival_orders.live_automatic_release_readiness()")).rows)
    .toEqual([{quota_ready:false}]);
  const data=await q.json();
  const buyer=await (await arrivalBuyer(new Request(api("orders?id="+data.id)))).json();
  expect(buyer.order).toMatchObject({state:"quoted",can_checkout:true,verified:{hotel,terminal:"T2"}});
  expect(JSON.stringify(buyer)).not.toContain("automaticDelivery");
  // Roll over to an edition with no presently eligible routes while retaining
  // the exact sealed previous edition for the already-issued quote.
  const rotate=JSON.stringify({format:"arrival-registry-rollover-v1",
    active:{version:"isolated-routing-stale",entries:[expired]},previous:active});
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_REPORT_REGISTRY",rotate);
  await shared.db.query("select arrival_orders.observe_live_automatic_worker($1)",[createHash("sha256").update(rotate).digest("hex")]);
  expect(await arrivalPublicOrderingOpen("www.goeast.ai")).toBe(true);
  expect(await arrivalPageAccess("www.goeast.ai")).toMatchObject({intakeOpen:true,fiveCity:true});
  const noCoverage=await arrivalBuyer(new Request(api("orders"),{method:"POST",
    headers:{origin:root,"content-type":"application/json","idempotency-key":randomUUID()},
    body:JSON.stringify({airport:"PVG",date:day,flight:"SQ850",hotel,preferences:[],termsAccepted:true})}));
  expect(noCoverage.status).toBe(422);
  expect((await noCoverage.json()).error).toMatch(/haven’t verified.*No payment was taken/);
  expect(calls).toEqual({flight:4,checkout:0});
  expect((await (await arrivalBuyer(new Request(api("orders?id="+data.id)))).json()).order.can_checkout).toBe(true);
  shared.userId=other;
  expect((await arrivalBuyer(request("orders?action=checkout",{id:data.id,acceptedQuote:true}))).status).toBe(409);
  shared.userId=owner;
  // Existing quote remains payable, with no extra flight query or second link.
  expect(await (await arrivalBuyer(request("orders?action=checkout",{id:data.id,acceptedQuote:true}))).json())
    .toMatchObject({url:"https://checkout.creem.io/ch_routing_fixture"});
  expect(calls).toEqual({flight:4,checkout:1});
  expect((await shared.db.query("select verified #>> '{automaticDelivery,evidence,registryVersion}' as registry from arrival_orders.orders where id=$1",[data.id])).rows)
    .toEqual([{registry:active.version}]);
  expect((await webhook("checkout.completed",paidCheckout)).status).toBe(200);
  const tick=await scheduledTick(new Request("https://"+process.env.VERCEL_URL+"/api/internal/arrival-fulfillment",
    {headers:{authorization:"Bearer "+process.env.CRON_SECRET}}));
  expect(tick.status).toBe(200);
  expect(await tick.json()).toMatchObject({ready:1,notificationsAccepted:1,healthy:true});
  expect((await arrivalBuyer(new Request(api("orders?id="+data.id+"&file=pdf")))).headers.get("content-type")).toBe("application/pdf");
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_INTAKE","no");
  expect((await arrivalBuyer(request("orders?action=checkout",{id:data.id,acceptedQuote:true}))).status).toBe(503);
  expect((await arrivalBuyer(new Request(api("orders?id="+data.id)))).status).toBe(200);
});

it("allows the first production cron tick in review standby without claiming readiness",async()=>{
  const deny=vi.fn(async()=>{throw Error("Review standby must not call a provider");});
  vi.stubGlobal("fetch",deny);
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_REPORT_REGISTRY","");
  await shared.db.exec("reset role; delete from arrival_orders.live_automatic_offer; delete from arrival_orders.live_automatic_runner_health; set role goeast_arrival_orders_runtime");
  const res=await scheduledTick(new Request("https://"+process.env.VERCEL_URL+"/api/internal/arrival-fulfillment",
    {headers:{authorization:"Bearer "+process.env.CRON_SECRET}}));
  expect(res.status).toBe(200);
  expect(await res.json()).toMatchObject({healthy:false,standby:true,ready:0,paymentRecovered:0,notificationsAccepted:0});
  expect((await shared.db.query("select * from arrival_orders.live_automatic_release_readiness()")).rows)
    .toMatchObject([{offer_ready:false,worker_ready:false}]);
  expect(deny).not.toHaveBeenCalled();
});
