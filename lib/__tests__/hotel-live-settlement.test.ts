import {readFileSync} from "node:fs";
import {createHmac} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";
import {afterEach,expect,test,vi} from "vitest";
const h=vi.hoisted(()=>({db:vi.fn()}));
vi.mock("@/lib/hotel-preview-db",()=>({hotelLiveDb:h.db,hotelPreviewDb:()=>null}));
import {POST} from "../../app/api/travel-cards/hotel/webhook/route";
import {startHotelCheckout} from "../hotel-payment-runtime";
const origin="https://www.goeast.ai", sku="prod_hotelcandidate", id="e0162178-3c9f-4c6e-81d5-364e184c9182",owner="65bc456b-c461-4dda-a4b4-2fd1f4d4c143";
const cfg={VERCEL_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co",HOTEL_LIVE_ENABLED:"yes",HOTEL_LIVE_INTAKE:"yes",HOTEL_LIVE_OPS_READY:"yes",HOTEL_LIVE_CREEM_KEY:"creem_fake",HOTEL_LIVE_CREEM_PRODUCT:sku,HOTEL_LIVE_WEBHOOK_SECRET:"local_synthetic_signed_webhook_secret",HOTEL_LIVE_NOTICE_FROM:"goeast@chinamed.cc",HOTEL_LIVE_NOTICE_TO:"operator@example.test",HOTEL_LIVE_RESEND_KEY:"re_fake",HOTEL_LIVE_OPERATOR_TOKEN:"long_synthetic_operator_token_for_test"};
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.resetAllMocks();});

test("signed synthetic live payment persists exactly one operator alert, then a signed refund blocks fulfillment",async()=>{
 for(const [k,v] of Object.entries(cfg))vi.stubEnv(k,v);
 const db=new PGlite();
 try{
  await db.exec("create role goeast_hotel_runtime; create role anon; create role authenticated;");
  await db.exec(readFileSync("supabase/travel-cards/install-live-candidate.sql","utf8"));
  await db.query("set role goeast_hotel_runtime");
  await db.query("with r as (insert into travel_cards.hotel_requests(id,owner_id,brief) values($1,$2,$3) returning id) insert into travel_cards.hotel_payments(id) select id from r",[id,owner,"{}"]);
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
    expect(payload.to).toEqual([cfg.HOTEL_LIVE_NOTICE_TO]);expect(payload.subject).toBe("[GoEast Hotel Card] Paid "+id);
    return Response.json({id:"94d6a23c-31cd-44a6-9b8c-8909770eee50"});
   }
   throw Error("Unexpected fixture origin");
  }));
  expect(await startHotelCheckout(pool as never,id,owner,origin)).toEqual({url:checkout.checkout_url});
  const signed=(type:string,object:unknown)=>{
   const body=JSON.stringify({eventType:type,object});
   return new Request(origin+"/api/travel-cards/hotel/webhook",{method:"POST",headers:{"creem-signature":createHmac("sha256",cfg.HOTEL_LIVE_WEBHOOK_SECRET).update(body).digest("hex")},body});
  };
  expect((await POST(signed("checkout.completed",complete))).status).toBe(200);
  expect((await POST(signed("checkout.completed",complete))).status).toBe(200);
  expect(send).toHaveBeenCalledTimes(1);
  const before=await db.query("select transaction_id,paid_at is not null as paid,notice_id from travel_cards.hotel_payments where id=$1",[id]);
  expect(before.rows[0]).toEqual({transaction_id:tx,paid:true,notice_id:"94d6a23c-31cd-44a6-9b8c-8909770eee50"});
  expect((await POST(signed("refund.created",{mode:"prod",transaction:{id:tx,mode:"prod"}}))).status).toBe(200);
  const blocked=await db.query("select blocked_at is not null as blocked from travel_cards.hotel_payments where id=$1",[id]);
  expect(blocked.rows[0]).toEqual({blocked:true});
 }finally{await db.close();}
},20_000);
