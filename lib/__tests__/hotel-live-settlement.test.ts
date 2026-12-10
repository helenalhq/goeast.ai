import {readFileSync} from "node:fs";
import {createHmac} from "node:crypto";
import {PDFDocument} from "pdf-lib";
import {PGlite} from "@electric-sql/pglite";
import {afterEach,expect,test,vi} from "vitest";
const h=vi.hoisted(()=>({db:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:owner,email_confirmed_at:"2026-12-10T00:00:00Z"}}})}})}));
vi.mock("@/lib/hotel-preview-db",()=>({hotelLiveDb:h.db,hotelPreviewDb:()=>null}));
import {POST} from "../../app/api/travel-cards/hotel/webhook/route";
import {GET as operatorGet,POST as operatorPost} from "../../app/api/travel-cards/hotel/route";
import {GET as retryNotices} from "../../app/api/internal/hotel-payment-notices/route";
import {hotelExceptionHealth} from "../hotel-payment-exceptions";
import {hotelOperatorSql,hotelSql} from "../hotel-card";
import {startHotelCheckout} from "../hotel-payment-runtime";
const syntheticBrief={city:"Chengdu",hotelA:"Grand Hyatt Chengdu",hotelB:"Fairmont Chengdu",checkIn:"2099-01-25",checkOut:"2099-01-28",budget:"USD 220",priority:"Two mornings in Century City"};
const origin="https://www.goeast.ai", sku="prod_hotelcandidate", id="e0162178-3c9f-4c6e-81d5-364e184c9182",owner="65bc456b-c461-4dda-a4b4-2fd1f4d4c143";
const cfg={VERCEL_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co",HOTEL_LIVE_ENABLED:"yes",HOTEL_LIVE_INTAKE:"yes",HOTEL_LIVE_OPS_READY:"yes",HOTEL_LIVE_CREEM_KEY:"creem_fake",HOTEL_LIVE_CREEM_PRODUCT:sku,HOTEL_LIVE_WEBHOOK_SECRET:"local_synthetic_signed_webhook_secret",HOTEL_LIVE_NOTICE_FROM:"goeast@chinamed.cc",HOTEL_LIVE_NOTICE_TO:"pcliu.fd@gmail.com",HOTEL_LIVE_RESEND_KEY:"re_fake",HOTEL_LIVE_OPERATOR_TOKEN:"long_synthetic_operator_token_for_test"};
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.resetAllMocks();});

test.each([false,true])("verified payment is handled exactly once, late=%s; refund blocks the paid row",async(late)=>{
 for(const [k,v] of Object.entries(cfg))vi.stubEnv(k,v);
 const db=new PGlite();
 try{
  await db.exec("create role goeast_hotel_runtime; create role anon; create role authenticated;");
  await db.exec(readFileSync("supabase/travel-cards/install-live-candidate.sql","utf8"));
  await db.exec(readFileSync("supabase/travel-cards/add-hotel-order-window.sql","utf8"));
  await db.exec(readFileSync("supabase/travel-cards/install-hotel-payment-exceptions.sql","utf8"));
  await db.query("set role goeast_hotel_runtime");
  await db.query("with r as (insert into travel_cards.hotel_requests(id,owner_id,brief,pay_by,ready_by) values($1,$2,$3,now()+interval '15 minutes',now()+interval '12 hours') returning id) insert into travel_cards.hotel_payments(id) select id from r",[id,owner,JSON.stringify(syntheticBrief)]);
  const pool={query:db.query.bind(db),connect:async()=>({query:db.query.bind(db),release:()=>{}})};
  h.db.mockReturnValue(pool);
  const ck="ch_hotelcandidate",tx="tran_hotelcandidate",ord="ord_hotelcandidate";
  const checkout={id:ck,mode:"prod",product:sku,request_id:id,status:"pending",checkout_url:"https://www.creem.io/checkout/"+sku+"/"+ck,metadata:{offer_id:"hotel_decision_card_v1",order_id:id,hotel_environment:"live"},success_url:origin+"/china-travel-cards/hotel?id="+id};
  const complete={...checkout,status:"completed",order:{id:ord,product:sku,status:"paid",type:"onetime",currency:"USD",amount:990,transaction:tx}};
  const txn={id:tx,product:sku,mode:"prod",order:ord,type:"payment",status:"paid",currency:"USD",amount:990,amount_paid:990,created_at:Date.now()};
  const send=vi.fn();
  vi.stubGlobal("fetch",vi.fn(async (url:string,init:RequestInit)=>{
   if(url==="https://api.creem.io/v1/products?product_id="+sku)return Response.json({id:sku,mode:"prod",price:990,currency:"USD",billing_type:"onetime",status:"active"});
   if(url==="https://api.creem.io/v1/checkouts"){
    expect(JSON.parse(init.body as string)).toEqual({product_id:sku,request_id:id,success_url:checkout.success_url,metadata:checkout.metadata});
    return Response.json(checkout);
   }
   if(url==="https://api.creem.io/v1/checkouts?checkout_id="+ck)return Response.json(complete);
   if(url==="https://api.creem.io/v1/transactions?transaction_id="+tx)return Response.json(txn);
   if(url==="https://api.resend.com/emails"){
    const payload=JSON.parse(init.body as string);send(payload);
    expect(payload.to).toEqual([cfg.HOTEL_LIVE_NOTICE_TO]);expect(payload.subject).toBe(late?"[GoEast Hotel Card] Payment needs review "+ck:"[GoEast Hotel Card] Paid "+id);
    return Response.json({id:"94d6a23c-31cd-44a6-9b8c-8909770eee50"});
   }
   throw Error("Unexpected fixture origin");
  }));
  expect(await startHotelCheckout(pool as never,id,owner,origin)).toEqual({url:checkout.checkout_url});
  if(late) txn.created_at=Date.now()+16*60_000;
  const signed=(type:string,object:unknown)=>{
   const body=JSON.stringify({eventType:type,object});
   return new Request(origin+"/api/travel-cards/hotel/webhook",{method:"POST",headers:{"creem-signature":createHmac("sha256",cfg.HOTEL_LIVE_WEBHOOK_SECRET).update(body).digest("hex")},body});
  };
  expect((await POST(signed("checkout.completed",complete))).status).toBe(200);
  expect((await POST(signed("checkout.completed",complete))).status).toBe(200);
  expect(send).toHaveBeenCalledTimes(1);
  const before=await db.query("select transaction_id,paid_at is not null as paid,notice_id from travel_cards.hotel_payments where id=$1",[id]);
  expect(before.rows[0]).toEqual({transaction_id:tx,paid:true,notice_id:"94d6a23c-31cd-44a6-9b8c-8909770eee50"});
  const work=(await db.query(hotelOperatorSql.listQueue)).rows;
  const lateQueue=(await db.query(hotelOperatorSql.lateQueue)).rows;
  expect(work.length).toBe(late?0:1);
  expect(lateQueue.length).toBe(late?1:0);
  expect((await db.query(hotelExceptionHealth)).rows[0]).toMatchObject({unresolvedPayments:late?1:0});
  const view=(await db.query(hotelSql.byOwner,[id,owner])).rows[0];
  expect(view).toMatchObject({state:late?"payment_review":"queued"});
  const mail=send.mock.calls[0]?.[0]?.text as string;
  expect(mail).not.toContain(cfg.HOTEL_LIVE_OPERATOR_TOKEN);
  const grant=/^Work grant: (gh1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/m.exec(mail)?.[1];
  const endpoint=origin+"/api/travel-cards/hotel";
  const read=(query:string,token=grant)=>operatorGet(new Request(endpoint+query,{headers:{authorization:"Bearer "+token}}));
  const command=(action:string,target:string,report?:object)=>operatorPost(new Request(endpoint,{method:"POST",headers:{authorization:"Bearer "+grant,"content-type":"application/json"},body:JSON.stringify({action,id:target,report})}));
  if(late){
    expect(grant).toBeUndefined();
    expect((await db.query(hotelOperatorSql.claim,[id,null])).rows).toHaveLength(0);
  }else{
   expect(grant).toBeTruthy();
   expect((await read("?view=queue")).status).toBe(403);
   expect((await read("?view=health")).status).toBe(403);
   expect((await read("?view=late-payments")).status).toBe(403);
   expect((await read("?view=operator&id="+owner)).status).toBe(403);
   expect((await read("?view=operator&id="+id,grant!.slice(0,-2)+(grant!.at(-2)==="A"?"B":"A")+grant!.slice(-1))).status).toBe(403);
   expect((await command("claim",owner)).status).toBe(403);
   expect(await (await read("?view=operator&id="+id)).json()).toMatchObject({id,state:"queued"});
   expect((await command("publish",id,{})).status).toBe(409);
   expect((await command("claim",id)).status).toBe(200);
   expect((await command("claim",id)).status).toBe(409);
   expect((await command("publish",id,{})).status).toBe(400);
   const checkedAt=new Date().toISOString();
   const report={pick:"B",decision:"Book Fairmont if total price stays in your budget.",reason:"Both events are in Century City, so prioritize arrival simplicity.",tradeoff:"Pick Grand Hyatt instead if events move downtown.",nextAction:"Compare taxes and confirm the first venue entrance.",limits:"Live rates and room availability were not verified.",sources:[{label:"Official hotel A",url:"https://www.hyatt.com/a",checkedAt},{label:"Official hotel B",url:"https://www.fairmont.com/b",checkedAt}]};
   expect((await command("publish",id,report)).status).toBe(200);
   expect((await command("publish",id,report)).status).toBe(409);
   expect(await (await read("?view=operator&id="+id)).json()).toMatchObject({id,state:"ready"});
   const pdf=await operatorGet(new Request(endpoint+"?view=pdf&id="+id));
   expect(pdf.status).toBe(200);
   expect((await PDFDocument.load(await pdf.arrayBuffer())).getTitle()).toContain("Fairmont Chengdu");
  }
  expect((await POST(signed("refund.created",{mode:"prod",transaction:{id:tx,mode:"prod"}}))).status).toBe(200);
  const blocked=await db.query("select blocked_at is not null as blocked from travel_cards.hotel_payments where id=$1",[id]);
  expect(blocked.rows[0]).toEqual({blocked:true});
  if(!late){
    expect((await read("?view=operator&id="+id)).status).toBe(404);
    expect((await command("publish",id,{})).status).toBe(409);
  }
 }finally{await db.close();}
},20_000);

test("signed paid hotel checkout without a matching order survives mail failure and sends one private alert on retry",async()=>{
 for(const [k,v] of Object.entries(cfg))vi.stubEnv(k,v);
 vi.stubEnv("HOTEL_LIVE_INTAKE","no");
 const db=new PGlite();
 try{
  await db.exec("create role goeast_hotel_runtime; create role anon; create role authenticated;");
  await db.exec(readFileSync("supabase/travel-cards/install-live-candidate.sql","utf8"));
  await db.exec(readFileSync("supabase/travel-cards/add-hotel-order-window.sql","utf8"));
  await db.exec(readFileSync("supabase/travel-cards/install-hotel-payment-exceptions.sql","utf8"));
  await db.query("set role goeast_hotel_runtime");
  h.db.mockReturnValue({query:db.query.bind(db)});
  const send=vi.fn()
    .mockResolvedValueOnce(Response.json({}, {status:503}))
    .mockResolvedValue(Response.json({id:"94d6a23c-31cd-44a6-9b8c-8909770eee50"}));
  vi.stubGlobal("fetch",vi.fn(async (url:string,init:RequestInit)=>{
   expect(url).toBe("https://api.resend.com/emails");
   const msg=JSON.parse(init.body as string);
   expect(msg.to).toEqual([cfg.HOTEL_LIVE_NOTICE_TO]);
   expect(msg.subject).toBe("[GoEast Hotel Card] Payment needs review ch_Orphanhotel");
   expect(JSON.stringify(msg)).not.toContain("buyer@example.test");
   expect(new Headers(init.headers).get("idempotency-key")).toBe("goeast-hotel-live-exception-ch_Orphanhotel");
   return send();
  }));
  const object={id:"ch_Orphanhotel",mode:"prod",status:"completed",product:sku,customer:{email:"buyer@example.test"},order:{id:"ord_Orphanhotel",product:sku,status:"paid"}};
  const post=(value:unknown,valid=true)=>{
   const body=JSON.stringify({eventType:"checkout.completed",object:value});
   const signature=valid?createHmac("sha256",cfg.HOTEL_LIVE_WEBHOOK_SECRET).update(body).digest("hex"):"0".repeat(64);
   return POST(new Request(origin+"/api/travel-cards/hotel/webhook",{method:"POST",headers:{"creem-signature":signature},body}));
  };
  expect((await post(object,false)).status).toBe(401);
  expect((await post({...object,mode:"test"})).status).toBe(200);
  expect((await post({...object,product:"prod_other"})).status).toBe(200);
  expect(send).not.toHaveBeenCalled();
  expect((await post(object)).status).toBe(503);
  expect(send).toHaveBeenCalledTimes(1);
  expect((await db.query("select checkout_id,notice_id from travel_cards.hotel_payment_exceptions")).rows)
    .toEqual([{checkout_id:"ch_Orphanhotel",notice_id:null}]);
  const cronUrl=origin+"/api/internal/hotel-payment-notices";
  const cronSecret="local_synthetic_hotel_notice_cron_secret";
  vi.stubEnv("CRON_SECRET",cronSecret);
  expect((await retryNotices(new Request(cronUrl))).status).toBe(404);
  vi.stubEnv("VERCEL_URL","goeast-verified-deploy.vercel.app");
  expect((await retryNotices(new Request("https://other.vercel.app/api/internal/hotel-payment-notices",{headers:{authorization:"Bearer "+cronSecret}}))).status).toBe(404);
  const retry=await retryNotices(new Request(cronUrl,{headers:{authorization:"Bearer "+cronSecret}}));
  expect(await retry.json()).toEqual({attempted:1,accepted:1});
  expect((await post({...object,metadata:{offer_id:"hotel_decision_card_v1",hotel_environment:"live",order_id:id}})).status).toBe(503);
  expect((await post(object)).status).toBe(503);
  expect(send).toHaveBeenCalledTimes(2);
  expect((await db.query("select checkout_id,notice_id from travel_cards.hotel_payment_exceptions")).rows)
    .toEqual([{checkout_id:"ch_Orphanhotel",notice_id:"94d6a23c-31cd-44a6-9b8c-8909770eee50"}]);
  expect((await db.query("select count(*)::int as n from travel_cards.hotel_payments")).rows).toEqual([{n:0}]);
  await db.query("set role anon");
  await expect(db.query("select * from travel_cards.hotel_payment_exceptions")).rejects.toThrow(/permission denied/);
 }finally{await db.close();}
},20_000);

test("expired window refuses both a new and a saved Creem link",async()=>{
 for(const [k,v] of Object.entries(cfg))vi.stubEnv(k,v);
 const fake=vi.fn();
 vi.stubGlobal("fetch",fake);
 for(const checkout_url of [null,"https://checkout.creem.io/ch_oldhotel"]){
  const query=vi.fn(async (sql:string)=>({rows:sql.includes("for update")?[{
    id,checkout_url,paid_at:null,blocked_at:null,pay_by:new Date(Date.now()-60_000),ready_by:new Date(Date.now()+3600_000)
  }]:[]}));
  const pool={connect:async()=>({query,release:()=>{}})};
  expect(await startHotelCheckout(pool as never,id,owner,origin)).toBeNull();
 }
 expect(fake).not.toHaveBeenCalled();
});
