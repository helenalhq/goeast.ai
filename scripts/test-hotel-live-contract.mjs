import test from "node:test";
import assert from "node:assert/strict";
import {hotelLiveSettings,hotelIntakeOpen,cleanHotelReturn,metadata,pendingCheckout,verifiedHotelPayment,paidNotice,HOTEL_TEST_SKU} from "../lib/hotel-checkout.mjs";
const e={VERCEL_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co",HOTEL_LIVE_ENABLED:"yes",HOTEL_LIVE_INTAKE:"yes",HOTEL_LIVE_OPS_READY:"yes",HOTEL_LIVE_CREEM_KEY:"creem_fixture",HOTEL_LIVE_CREEM_PRODUCT:"prod_hotelcandidate",HOTEL_LIVE_WEBHOOK_SECRET:"whsec_fixture_long_enough_to_verify",HOTEL_LIVE_NOTICE_FROM:"goeast@chinamed.cc",HOTEL_LIVE_NOTICE_TO:"operator@example.test",HOTEL_LIVE_RESEND_KEY:"re_fixture",HOTEL_LIVE_OPERATOR_TOKEN:"long_synthetic_operator_token_for_test"};
const host="https://www.goeast.ai";
const id="e0162178-3c9f-4c6e-81d5-364e184c9182";
const checkoutId="ch_Candidate";
test("candidate stays closed unless live-only independent settings are complete",()=>{
 const c=hotelLiveSettings(host,e);
 assert.equal(c.mode,"live"); assert.equal(hotelIntakeOpen(c,e),true);
 assert.equal(hotelIntakeOpen(c,{...e,HOTEL_LIVE_OPS_READY:"no"}),false);
 assert.equal(hotelIntakeOpen(c,{...e,HOTEL_LIVE_INTAKE:"no"}),false);
 for(const patch of [{HOTEL_LIVE_ENABLED:"no"},{HOTEL_LIVE_CREEM_PRODUCT:HOTEL_TEST_SKU},{HOTEL_LIVE_CREEM_KEY:"creem_test_fixture"},{HOTEL_LIVE_NOTICE_TO:""},{HOTEL_LIVE_OPERATOR_TOKEN:"short"},{VERCEL_ENV:"preview"},{NEXT_PUBLIC_SUPABASE_URL:"https://prmwojrejszfdmoqebxb.supabase.co"}])assert.equal(hotelLiveSettings(host,{...e,...patch}),null);
 assert.equal(hotelLiveSettings("https://preview.goeast.ai",e),null);
});
test("a live checkout is not a test checkout; only the real mode, SKU, transaction, amount and bound destination count",()=>{
 const c=hotelLiveSettings(host,e);
 const base={id:checkoutId,status:"pending",mode:"prod",product:c.sku,request_id:id,metadata:metadata(id,c),success_url:host+"/china-travel-cards/hotel?id="+id,checkout_url:"https://www.creem.io/checkout/"+c.sku+"/"+checkoutId};
 assert.equal(pendingCheckout(id,base,c)?.id,checkoutId);
 assert.equal(pendingCheckout(id,{...base,mode:"test"},c),null);
 assert.equal(pendingCheckout(id,{...base,checkout_url:"https://www.creem.io/test/checkout/"+c.sku+"/"+checkoutId},c),null);
 assert.equal(pendingCheckout(id,{...base,product:HOTEL_TEST_SKU},c),null);
 const order={id:"ord_Candidate",transaction:"tran_Candidate",product:c.sku,status:"paid",type:"onetime",currency:"USD",amount:990};
 const checkout={...base,status:"completed",order};
 const payment={id:order.transaction,type:"payment",status:"paid",mode:"prod",order:order.id,currency:"USD",amount:990,amount_paid:990,created_at:Date.parse("2026-12-08T11:24:00Z")};
 const row={id,checkout_id:checkoutId,created_at:new Date("2026-12-08T11:20:00Z")};
 assert.equal(verifiedHotelPayment(row,checkout,checkout,payment,c)?.transaction,order.transaction);
 assert.equal(verifiedHotelPayment(row,checkout,checkout,{...payment,mode:"test"},c),null);
 assert.equal(verifiedHotelPayment(row,checkout,checkout,{...payment,amount_paid:1},c),null);
 assert.equal(verifiedHotelPayment(row,checkout,checkout,{...payment,refunded_amount:1},c),null);
 const notice=paidNotice(id,c);
 assert.equal(notice.subject,"[GoEast Hotel Card] Paid "+id);assert.ok(!notice.text.includes("@"));assert.notEqual(notice.key,paidNotice(id).key);
});
test("the production return page strips Creem redirect fields without trusting them as payment proof",()=>{
 assert.deepEqual(cleanHotelReturn({id,signature:"do-not-retain",order_id:"ord_Candidate"}),{id,redirectTo:"/china-travel-cards/hotel?id="+id});
 assert.equal(cleanHotelReturn({id:"invalid"}).redirectTo,"/china-travel-cards/hotel");
 assert.equal(cleanHotelReturn({id}).redirectTo,null);
});
