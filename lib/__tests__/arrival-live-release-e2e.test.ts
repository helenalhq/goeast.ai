import {afterAll,beforeAll,expect,it,vi} from "vitest";
import {readFileSync} from "node:fs";
import {createHmac,randomUUID} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";
import {PDFDocument} from "pdf-lib";
import {arrivalBuyer,arrivalOperator,arrivalWebhook} from "../arrival-orders-runtime";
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
  for(const f of ["install.sql","notice-retry.sql","buyer-quote-notice.sql","five-city-airports.sql","live-automatic-delivery.sql"])await db.exec(suite(f));
  await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'buyer@example.test',now()),($2,'other@example.test',now())",[owner,other]);
  await db.query("insert into arrival_orders.live_automatic_offer(product,enabled_at) values($1,now()-interval '1 minute')",[product]);
  await db.exec("set role goeast_arrival_orders_runtime");
  for(const [k,v] of Object.entries({VERCEL_ENV:"production",ARRIVAL_ORDERS_MODE:"live",ARRIVAL_ORDERS_LIVE_APPROVED:"yes",
    ARRIVAL_ORDERS_ORIGIN:root,ARRIVAL_ORDERS_PRODUCT:legacy,ARRIVAL_ORDERS_CREEM_KEY:"creem_local_fixture",
    ARRIVAL_ORDERS_CREEM_SIGNING_SECRET:secret,ARRIVAL_ORDERS_OPERATOR_ID:actor,ARRIVAL_ORDERS_OPERATOR_TOKEN:token,
    ARRIVAL_ORDERS_DB_PROJECT:project,ARRIVAL_ORDERS_DB_URL:"postgresql://goeast_arrival_orders_runtime."+project+":not-real@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres",
    ARRIVAL_ORDERS_LIVE_NOTICES:"enabled",ARRIVAL_ORDERS_LIVE_NOTICE_TO:"ops@example.test",ARRIVAL_ORDERS_LIVE_RESEND_KEY:"re_test_no_network"}))vi.stubEnv(k,v);
},15000);
afterAll(async()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();await shared.db.close();});

it("uses one scoped order for quote, checkout, verified payment, actual downloads, captured buyer mail, and refund",async()=>{
  const day=date(), hotel="Example verified hotel", checkedAt=iso(-1000);
  const route={airport:"CAN",terminal:"T2",branch:"isolated-test-hotel",routeId:"isolated-test-route",aliases:[hotel],
    validFrom:day,validUntil:day,reviewedAt:iso(-2000),expiresAt:iso(4*86_400_000),exitFrom:"09:00",exitBefore:"17:00",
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
    amount_paid:1290,currency:"USD",created_at:iso()};
  const email:{to:string[];subject:string;text:string;key:string|null}[]=[];
  vi.stubGlobal("fetch",vi.fn(async(url:string,params:RequestInit)=>{
    if(url===market+"checkouts?checkout_id="+checkoutId)return Response.json(checkout);
    if(url===market+"transactions?transaction_id="+transactionId)return Response.json(transaction);
    if(url==="https://api.resend.com/emails"){
      email.push({...JSON.parse(String(params.body)),key:new Headers(params.headers).get("Idempotency-Key")});
      return Response.json({id:randomUUID()});
    }
    throw Error("Unmocked external request: "+url);
  }));
  expect((await webhook("checkout.completed",checkout)).status).toBe(200);
  expect((await webhook("checkout.completed",checkout)).status).toBe(200);
  shared.userId=owner;
  const buyer=(suffix="")=>arrivalBuyer(new Request(api("orders?id="+id+suffix)));
  expect((await (await buyer()).json()).order).toMatchObject({state:"paid",can_checkout:false});
  expect((await buyer("&file=pdf")).status).toBe(404);
  expect(await (await arrivalOperator(request("operator",{action:"runAutomaticDelivery"}))).json()).toEqual({state:"ready"});
  expect(await (await arrivalOperator(request("operator",{action:"runAutomaticDelivery"}))).json()).toEqual({state:"idle"});
  const pdf=await buyer("&file=pdf"), png=await buyer("&file=png");
  expect(pdf.headers.get("content-type")).toBe("application/pdf");
  expect((await PDFDocument.load(await pdf.arrayBuffer())).getPageCount()).toBe(1);
  expect(png.headers.get("content-type")).toBe("image/png");
  expect(Buffer.from(await png.arrayBuffer()).readUInt32BE(16)).toBe(1100);
  shared.userId=other;expect((await buyer("&file=pdf")).status).toBe(404);shared.userId=owner;
  expect(await (await arrivalOperator(request("operator",{action:"retryNotices"}))).json()).toMatchObject({attempted:1,accepted:1});
  expect(await (await arrivalOperator(request("operator",{action:"retryNotices"}))).json()).toMatchObject({attempted:0,accepted:0});
  const ready=email.filter(x=>x.subject==="Your GoEast Arrival Check is ready");
  expect(ready).toHaveLength(1);expect(ready[0].to).toEqual(["buyer@example.test"]);
  expect(ready[0].text).toContain("/order?id="+id);
  expect(ready[0].text).not.toContain(hotel);
  expect((await webhook("refund.created",{mode:"prod",transaction:{id:transactionId}})).status).toBe(200);
  expect((await buyer("&file=pdf")).status).toBe(404);expect((await buyer("&file=png")).status).toBe(404);
  expect((await (await buyer()).json()).order).toMatchObject({state:"revoked",can_checkout:false});
},25000);
