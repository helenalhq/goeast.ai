import type {Pool,PoolClient} from "pg";
import {hotelPreviewDb} from "./hotel-preview-db";
import {arrivalNoticeSettings} from "./arrival-live-release";
import {isId,providerId} from "./arrival-order-binding.mjs";
import {HOTEL_TEST_SKU,HOTEL_ORIGIN,metadata,pendingCheckout,successUrl,verifiedHotelPayment,paidNotice} from "./hotel-checkout.mjs";
type PaymentRow={id:string;checkout_id:string|null;checkout_url:string|null;created_at:Date;paid_at:Date|null;blocked_at:Date|null;notice_id:string|null;transaction_id:string|null};
export function hotelPaymentConfigured(){
 return process.env.VERCEL_ENV==="preview"&&process.env.ARRIVAL_ORDERS_ORIGIN===HOTEL_ORIGIN&&
    /^creem_test_[A-Za-z0-9_-]+$/.test(process.env.ARRIVAL_ORDERS_CREEM_KEY??"");
}
async function creem(path:string,payload?:object){
 const response=await fetch("https://test-api.creem.io/v1/"+path,{method:payload?"POST":"GET",
  headers:{"x-api-key":process.env.ARRIVAL_ORDERS_CREEM_KEY!,"content-type":"application/json"},
  ...(payload?{body:JSON.stringify(payload)}:{}),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000)});
 if(!response.ok){console.warn("[hotel-payments] Creem response",response.status);throw Error("Test Creem request failed");}
 return response.json();
}
async function transaction<T>(p:Pool,work:(c:PoolClient)=>Promise<T>){
 const client=await p.connect();let committed=false;
 try{await client.query("BEGIN"); await client.query("SET LOCAL lock_timeout='3s'");
  const value=await work(client); await client.query("COMMIT");committed=true;return value;
 }finally{client.release(!committed);}
}
export async function startHotelCheckout(p:Pool,id:string,owner:string){
 if(!hotelPaymentConfigured())return null;
 return transaction(p,async client=>{
  const row=(await client.query<PaymentRow>(`select x.* from travel_cards.hotel_payments x
  join travel_cards.hotel_requests r on r.id=x.id where x.id=$1 and r.owner_id=$2 for update of x`,[id,owner])).rows[0];
  if(!row||row.paid_at||row.blocked_at)return null;
  if(row.checkout_url)return {url:row.checkout_url};
  const response=await creem("checkouts",{product_id:HOTEL_TEST_SKU,request_id:id,success_url:successUrl(id),metadata:metadata(id)});
  const ck=pendingCheckout(id,response);
  if(!ck)throw Error("Test checkout binding did not match");
  await client.query("update travel_cards.hotel_payments set checkout_id=$2,checkout_url=$3 where id=$1",[id,ck.id,ck.url]);
  return {url:ck.url};
 });
}
async function sendPaidNotice(p:Pool,id:string){
 const cfg=arrivalNoticeSettings("test",HOTEL_ORIGIN);
 // This is an internal test only. Never use buyer email or a live notification fallback.
 if(cfg?.to.toLowerCase()!=="pcliu.fd@gmail.com")return;
 const row=(await p.query(`select id from travel_cards.hotel_payments
 where id=$1 and paid_at is not null and paid_at>now()-interval '20 hours' and notice_id is null and blocked_at is null`,[id])).rows[0];
 if(!row)return;
 const n=paidNotice(id);
 const response=await fetch("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(5000),
  headers:{authorization:"Bearer "+cfg.key,"content-type":"application/json","idempotency-key":n.key},
  body:JSON.stringify({from:"goeast@chinamed.cc",to:[cfg.to],subject:n.subject,text:n.text})});
 if(!response.ok){console.warn("[hotel-payments] notice retry needed",response.status);throw Error("Test notice delivery pending");}
 const receipt=(await response.json()).id;
 if(!isId(receipt))throw Error("Test notice receipt missing");
 await p.query("update travel_cards.hotel_payments set notice_id=$2 where id=$1 and notice_id is null",[id,receipt]);
}
async function settle(p:Pool,row:PaymentRow,event:unknown){
 if(row.blocked_at||!providerId(row.checkout_id,"ch_"))return;
 if(!row.paid_at){
  const checkout=await creem("checkouts?checkout_id="+encodeURIComponent(row.checkout_id!));
  if(checkout.status!=="completed"){
   if(event)throw Error("Verified event waiting for checkout data");
   return;
  }
  if(!providerId(checkout.order?.transaction,"tran_"))throw Error("Paid checkout lacks transaction");
  const txn=await creem("transactions?transaction_id="+encodeURIComponent(checkout.order.transaction));
  const proof=verifiedHotelPayment(row,event,checkout,txn);
  if(!proof){console.warn("[hotel-payments] payment evidence not matched",JSON.stringify({
    ckMode:checkout.mode,ckStatus:checkout.status,ckProductMatch:(typeof checkout.product==="string"?checkout.product:checkout.product?.id)===HOTEL_TEST_SKU,
    ckRequestPresent:!!checkout.request_id,ckRequestMatch:checkout.request_id===row.id,
    ckMetadataMatch:checkout.metadata?.order_id===row.id,ckOfferMatch:checkout.metadata?.offer_id===metadata(row.id).offer_id,
    hotelEnv:checkout.metadata?.hotel_environment,orderType:checkout.order?.type,orderStatus:checkout.order?.status,
    orderCurrency:checkout.order?.currency,orderAmount:checkout.order?.amount,orderSubtotal:checkout.order?.sub_total,
    txType:txn.type,txMode:txn.mode,txStatus:txn.status,txCurrency:txn.currency,txAmount:txn.amount,txPaid:txn.amount_paid,
    txTax:txn.tax_amount,txRefund:txn.refunded_amount,txDiscount:txn.discount_amount,txOrderMatch:(typeof txn.order==="string"?txn.order:txn.order?.id)===checkout.order?.id,
    beforeOrder:Date.parse(txn.created_at)<+row.created_at,hasValidTimestamp:Number.isFinite(Date.parse(txn.created_at)),timestampKind:typeof txn.created_at
   }));throw Error("Payment evidence not matched");}
  await transaction(p,async client=>{
   await client.query("select pg_advisory_xact_lock(hashtextextended($1,71))",[proof.transaction]);
   const blocked=(await client.query("select 1 from travel_cards.hotel_payment_blocks where transaction_id=$1",[proof.transaction])).rows[0];
   await client.query(`update travel_cards.hotel_payments set provider_order=$2,transaction_id=$3,paid_at=$4,
      blocked_at=case when $5::boolean then now() else blocked_at end
      where id=$1 and paid_at is null and checkout_id=$6`,[row.id,proof.order,proof.transaction,proof.paidAt,!!blocked,row.checkout_id]);
  });
 }
 await sendPaidNotice(p,row.id);
}
export async function syncHotelCheckout(p:Pool,id:string,owner:string){
 const row=(await p.query<PaymentRow>(`select x.* from travel_cards.hotel_payments x join travel_cards.hotel_requests r on r.id=x.id
   where x.id=$1 and r.owner_id=$2 and x.checkout_id is not null and (x.paid_at is null or x.notice_id is null)`,[id,owner])).rows[0];
 if(row)try{await settle(p,row,null);}catch{console.warn("[hotel-payments] buyer refresh could not reconcile");}
}
// Only reachable after the existing canonical Preview webhook has checked the raw-body signature.
export async function acceptSignedHotelCheckout(object:{id?:string;metadata?:{order_id?:string}}){
 const p=hotelPreviewDb();if(!p||!hotelPaymentConfigured())throw Error("Test order database is unavailable");
 const id=object.metadata?.order_id;
 if(!isId(id)||!providerId(object.id,"ch_"))return;
 const row=(await p.query<PaymentRow>("select * from travel_cards.hotel_payments where id=$1",[id])).rows[0];
 if(!row)return;
 if(!row.checkout_id)throw Error("Checkout is still being written");
 if(row.checkout_id===object.id)await settle(p,row,object);
}
export async function recordSignedHotelBlock(transactionId:string){
 // The shared receiver forwards all signed test refunds; non-hotel IDs are harmless and carry no buyer data.
 const p=hotelPreviewDb();if(!p||!hotelPaymentConfigured())throw Error("Test order database is unavailable");
 await transaction(p,async client=>{
   await client.query("select pg_advisory_xact_lock(hashtextextended($1,71))",[transactionId]);
   await client.query("insert into travel_cards.hotel_payment_blocks(transaction_id) values($1) on conflict do nothing",[transactionId]);
   await client.query("update travel_cards.hotel_payments set blocked_at=coalesce(blocked_at,now()) where transaction_id=$1",[transactionId]);
 });
}
