import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {PDFDocument} from "pdf-lib";
import {afterEach,expect,test,vi} from "vitest";
const h=vi.hoisted(()=>({liveDb:vi.fn(),previewDb:vi.fn(),auth:vi.fn(),checkout:vi.fn(),sync:vi.fn()}));
vi.mock("@/lib/hotel-preview-db",()=>({hotelLiveDb:h.liveDb,hotelPreviewDb:h.previewDb}));
vi.mock("@/lib/supabase/server",()=>({createClient:h.auth}));
vi.mock("@/lib/hotel-payment-runtime",()=>({hotelPaymentConfigured:()=>true,startHotelCheckout:h.checkout,syncHotelCheckout:h.sync}));
import {GET,POST} from "../../app/api/travel-cards/hotel/route";
const host="https://www.goeast.ai",url=host+"/api/travel-cards/hotel";
const buyer="65bc456b-c461-4dda-a4b4-2fd1f4d4c143",other="a34e370d-526a-4030-84cf-c16e8dcfb5d0";
const env={VERCEL_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co",HOTEL_LIVE_ENABLED:"yes",HOTEL_LIVE_CREEM_KEY:"creem_fixture",HOTEL_LIVE_CREEM_PRODUCT:"prod_hotelcandidate",HOTEL_LIVE_WEBHOOK_SECRET:"synthetic_live_webhook_secret",HOTEL_LIVE_NOTICE_FROM:"goeast@chinamed.cc",HOTEL_LIVE_NOTICE_TO:"operator@example.test",HOTEL_LIVE_RESEND_KEY:"re_fixture",HOTEL_LIVE_OPERATOR_TOKEN:"long_synthetic_operator_token_for_test"};
const brief={city:"Chengdu",hotelA:"Grand Hyatt Chengdu",hotelB:"Fairmont Chengdu",checkIn:"2099-01-25",checkOut:"2099-01-28",budget:"USD 220",priority:"Two early arrivals to Century City"};
const call=(action:string,data:object={},staff=false)=>POST(new Request(url,{method:"POST",headers:{origin:host,"content-type":"application/json",...(staff?{authorization:"Bearer "+env.HOTEL_LIVE_OPERATOR_TOKEN}:{})},body:JSON.stringify({action,...data})}));
const login=(id=buyer,confirmed=true)=>h.auth.mockResolvedValue({auth:{getUser:async()=>({data:{user:{id,email_confirmed_at:confirmed?new Date().toISOString():null}}})}});
afterEach(()=>{vi.unstubAllEnvs();vi.resetAllMocks();});

test("synthetic live-path buyer needs a confirmed account, valid payment, and ownership; an intake pause preserves report access",async()=>{
 for(const [k,v] of Object.entries(env))vi.stubEnv(k,v);
 const db=new PGlite();
 try{
  await db.exec("create role goeast_hotel_runtime; create role anon; create role authenticated;");
  await db.exec(readFileSync("supabase/travel-cards/install-live-candidate.sql","utf8"));
  await db.exec(readFileSync("supabase/travel-cards/add-hotel-order-window.sql","utf8"));
  expect((await db.query("select has_schema_privilege('authenticated','travel_cards','USAGE') as access")).rows[0]).toEqual({access:false});
  await db.query("set role goeast_hotel_runtime");
  h.liveDb.mockReturnValue(db);
  login();
  expect((await call("submit",{brief})).status).toBe(503);
  vi.stubEnv("HOTEL_LIVE_INTAKE","yes");vi.stubEnv("HOTEL_LIVE_OPS_READY","yes");
  login(buyer,false);
  expect((await call("submit",{brief})).status).toBe(401);
  login();
  const submitted=await call("submit",{brief});
  expect(submitted.status).toBe(201);
  const {id}=await submitted.json();
  expect((await call("claim",{id},true)).status).toBe(409);
  const qaHeader={authorization:"Bearer "+env.HOTEL_LIVE_OPERATOR_TOKEN};
  expect((await GET(new Request(url+"?view=operator&id="+id,{headers:qaHeader}))).status).toBe(404);
  await db.query("update travel_cards.hotel_payments set checkout_id='ch_fixture',checkout_url='url',provider_order='ord_fixture',transaction_id='tran_fixture',paid_at=now() where id=$1",[id]);
  const health=()=>new Request(url+"?view=health",{headers:qaHeader});
  expect((await GET(new Request(url+"?view=health"))).status).toBe(403);
  expect(await (await GET(health())).json()).toMatchObject({paidOutstanding:1,missingNotice:1,blockedPayments:0});
  // The mail provider may accept but never deliver. The protected queue
  // must still be authoritative, independent of its notice receipt.
  await db.query("update travel_cards.hotel_payments set notice_id='mock-provider-accepted' where id=$1",[id]);
  expect((await GET(new Request(url+"?view=queue"))).status).toBe(403);
  const queue=()=>new Request(url+"?view=queue",{headers:qaHeader});
  expect(await (await GET(queue())).json()).toMatchObject({requests:[{id,state:"queued",readyBy:expect.any(String)}]});
  expect((await call("claim",{id},true)).status).toBe(200);
  expect((await call("claim",{id},true)).status).toBe(409);
  const now=new Date().toISOString();
  const report={pick:"B",decision:"Choose the district closer to the early events.",reason:"Your scheduled mornings are in Century City.",tradeoff:"Switch to the central hotel if the event moves.",nextAction:"Check the hall entrance and compare taxes.",limits:"Live prices and availability were not verified.",sources:[{label:"Official A",url:"https://www.hyatt.com/a",checkedAt:now},{label:"Official B",url:"https://www.fairmont.com/b",checkedAt:now}]};
  expect((await call("publish",{id,report},true)).status).toBe(200);
  vi.stubEnv("HOTEL_LIVE_INTAKE","no");
  const req=()=>new Request(url+"?view=pdf&id="+id);
  const pdf=await GET(req());expect(pdf.status).toBe(200);
  expect((await PDFDocument.load(await pdf.arrayBuffer())).getTitle()).toContain("Fairmont Chengdu");
  login(other);
  expect((await GET(req())).status).toBe(404);
  login();
  await db.query("update travel_cards.hotel_payments set blocked_at=now() where id=$1",[id]);
  expect((await GET(req())).status).toBe(409);
  expect(await (await GET(health())).json()).toMatchObject({paidOutstanding:0,blockedPayments:1});
  expect(h.previewDb).not.toHaveBeenCalled();
 }finally{await db.close();}
},20_000);
