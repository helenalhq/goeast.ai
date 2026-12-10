import type {Pool,PoolClient} from "pg";
import {hotelLiveDb,hotelPreviewDb} from "./hotel-preview-db";
import {issueHotelWorkGrant} from "./hotel-work-grant.mjs";
import {arrivalNoticeSettings} from "./arrival-live-release";
import {isId,providerId} from "./arrival-order-binding.mjs";
import {HOTEL_ORIGIN,hotelSandbox,hotelLiveSettings,hotelIntakeOpen,hotelLiveProductMatches,hotelWorkNoticeBound,metadata,pendingCheckout,successUrl,verifiedHotelPayment,paidNotice,hotelWindowOpen,hotelWasLate} from "./hotel-checkout.mjs";
type PaymentRow={id:string;checkout_id:string|null;checkout_url:string|null;created_at:Date;paid_at:Date|null;blocked_at:Date|null;notice_id:string|null;transaction_id:string|null;pay_by?:Date|null;ready_by?:Date|null;late_payment_at:Date|null};
export function hotelPaymentConfigured(){
 return process.env.VERCEL_ENV==="preview"&&process.env.ARRIVAL_ORDERS_ORIGIN===HOTEL_ORIGIN&&
    /^creem_test_[A-Za-z0-9_-]+$/.test(process.env.ARRIVAL_ORDERS_CREEM_KEY??"");
}
function merchant(origin:string){
 if(origin!==HOTEL_ORIGIN)return hotelLiveSettings(origin);
 const key=process.env.ARRIVAL_ORDERS_CREEM_KEY;
 return hotelPaymentConfigured()&&key ? {...hotelSandbox,creemKey:key} : null;
}
type Merchant=NonNullable<ReturnType<typeof merchant>>;
async function creem(cfg:Merchant,path:string,payload?:object){
 const response=await fetch(cfg.api+path,{method:payload?"POST":"GET",
  headers:{"x-api-key":cfg.creemKey!,"content-type":"application/json"},
  ...(payload?{body:JSON.stringify(payload)}:{}),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000)});
 if(!response.ok){console.warn("[hotel-payments] Creem response",response.status);throw Error("Creem request failed");}
 return response.json();
}
async function transaction<T>(p:Pool,work:(c:PoolClient)=>Promise<T>){
 const client=await p.connect();let committed=false;
 try{await client.query("BEGIN"); await client.query("SET LOCAL lock_timeout='3s'");
  const value=await work(client); await client.query("COMMIT");committed=true;return value;
 }finally{client.release(!committed);}
}
export async function startHotelCheckout(p:Pool,id:string,owner:string,origin=HOTEL_ORIGIN){
 const cfg=merchant(origin);
 if(!cfg||!hotelIntakeOpen(cfg))return null;
 return transaction(p,async client=>{
  const row=(await client.query<PaymentRow>(`select x.*,r.pay_by,r.ready_by from travel_cards.hotel_payments x
  join travel_cards.hotel_requests r on r.id=x.id where x.id=$1 and r.owner_id=$2 for update of x`,[id,owner])).rows[0];
  if(!row||row.paid_at||row.blocked_at||!hotelWindowOpen({payBy:row.pay_by,readyBy:row.ready_by}))return null;
  // Do not touch the provider at all for a stale or ineligible request.
  if(cfg.mode==="live"&&!hotelLiveProductMatches(await creem(cfg,"products?product_id="+encodeURIComponent(cfg.sku)),cfg))
   throw Error("Hotel catalog item not verified");
  if(!hotelWindowOpen({payBy:row.pay_by,readyBy:row.ready_by}))return null;
  if(row.checkout_url)return {url:row.checkout_url};
  const response=await creem(cfg,"checkouts",{product_id:cfg.sku,request_id:id,success_url:successUrl(id,cfg),metadata:metadata(id,cfg)});
  const ck=pendingCheckout(id,response,cfg);
  if(!ck)throw Error("Checkout binding did not match");
  await client.query("update travel_cards.hotel_payments set checkout_id=$2,checkout_url=$3 where id=$1",[id,ck.id,ck.url]);
  return hotelWindowOpen({payBy:row.pay_by,readyBy:row.ready_by})?{url:ck.url}:null;
 });
}
async function sendPaidNotice(p:Pool,id:string,cfg:Merchant){
 const preview=cfg.mode==="test"?arrivalNoticeSettings("test",HOTEL_ORIGIN):null;
 // Internal operations only: never use the buyer's email or send a receipt.
 const ncfg=cfg.mode==="test"
  ? (preview?.to.toLowerCase()==="pcliu.fd@gmail.com"?{key:preview.key,to:preview.to,from:"goeast@chinamed.cc"}:null)
  : ("resend" in cfg?{key:cfg.resend,to:cfg.to,from:cfg.from}:null);
 if(!ncfg)return;
 const row=(await p.query<PaymentRow>(`select id,checkout_id,paid_at,late_payment_at from travel_cards.hotel_payments
 where id=$1 and paid_at is not null and paid_at>now()-interval '20 hours' and notice_id is null and blocked_at is null`,[id])).rows[0];
 if(!row)return;
 const n=row.late_payment_at
  ? {subject:(cfg.mode==="test"?"[GoEast Hotel Card Test] ":"[GoEast Hotel Card] ")+"Payment needs review "+row.checkout_id,
     text:"Payment arrived after the checkout deadline. Verify the checkout and resolve it before starting work. No refund has been issued.",
     key:"goeast-hotel-"+cfg.mode+"-late-"+id}
  : paidNotice(id,cfg);
 // Add the order-scoped grant only to the existing approved private inbox.
 // No reusable/shared token is disclosed and no exception or Preview email gets a grant.
 if(hotelWorkNoticeBound(cfg)&&!row.late_payment_at&&"opsToken" in cfg){
  const grant=issueHotelWorkGrant({id,checkoutId:row.checkout_id,paidAt:row.paid_at},cfg.opsToken);
  if(grant)n.text+="\nWork grant: "+grant;
 }
 const response=await fetch("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(5000),
  headers:{authorization:"Bearer "+ncfg.key,"content-type":"application/json","idempotency-key":n.key},
  body:JSON.stringify({from:ncfg.from,to:[ncfg.to],subject:n.subject,text:n.text})});
 if(!response.ok){console.warn("[hotel-payments] notice retry needed",response.status);throw Error("Hotel notice delivery pending");}
 const receipt=(await response.json()).id;
 if(!isId(receipt))throw Error("Hotel notice receipt missing");
 await p.query("update travel_cards.hotel_payments set notice_id=$2 where id=$1 and notice_id is null",[id,receipt]);
}
async function settle(p:Pool,row:PaymentRow,event:unknown,cfg:Merchant){
 if(row.blocked_at||!providerId(row.checkout_id,"ch_"))return;
 if(!row.paid_at){
  const checkout=await creem(cfg,"checkouts?checkout_id="+encodeURIComponent(row.checkout_id!));
  if(checkout.status!=="completed"){
   if(event)throw Error("Verified event waiting for checkout data");
   return;
  }
  if(!providerId(checkout.order?.transaction,"tran_"))throw Error("Paid checkout lacks transaction");
  const txn=await creem(cfg,"transactions?transaction_id="+encodeURIComponent(checkout.order.transaction));
  const proof=verifiedHotelPayment(row,event,checkout,txn,cfg);
  if(!proof){console.warn("[hotel-payments] payment evidence not matched");throw Error("Payment evidence not matched");}
  await transaction(p,async client=>{
   await client.query("select pg_advisory_xact_lock(hashtextextended($1,71))",[proof.transaction]);
   const blocked=(await client.query("select 1 from travel_cards.hotel_payment_blocks where transaction_id=$1",[proof.transaction])).rows[0];
   await client.query(`update travel_cards.hotel_payments set provider_order=$2,transaction_id=$3,paid_at=$4,
      late_payment_at=case when $7::boolean then $4::timestamptz else null end,
      blocked_at=case when $5::boolean then now() else blocked_at end
      where id=$1 and paid_at is null and checkout_id=$6`,[row.id,proof.order,proof.transaction,proof.paidAt,!!blocked,row.checkout_id,hotelWasLate(row.pay_by,proof.paidAt)]);
  });
 }
 await sendPaidNotice(p,row.id,cfg);
}
export async function syncHotelCheckout(p:Pool,id:string,owner:string,origin=HOTEL_ORIGIN){
 const cfg=merchant(origin);if(!cfg)return;
 const row=(await p.query<PaymentRow>(`select x.*,r.pay_by from travel_cards.hotel_payments x join travel_cards.hotel_requests r on r.id=x.id
   where x.id=$1 and r.owner_id=$2 and x.checkout_id is not null and (x.paid_at is null or x.notice_id is null)`,[id,owner])).rows[0];
 if(row)try{await settle(p,row,null,cfg);}catch{console.warn("[hotel-payments] buyer refresh could not reconcile");}
}
// Call only after the matching endpoint has verified the raw-body signature.
export async function acceptSignedHotelCheckout(object:{id?:string;metadata?:{order_id?:string}},origin=HOTEL_ORIGIN){
 const cfg=merchant(origin);const p=origin===HOTEL_ORIGIN?hotelPreviewDb():hotelLiveDb(origin);
 if(!p||!cfg)throw Error("Hotel order database is unavailable");
 const id=object.metadata?.order_id;
 if(!isId(id)||!providerId(object.id,"ch_"))return false;
 const row=(await p.query<PaymentRow>("select x.*,r.pay_by from travel_cards.hotel_payments x join travel_cards.hotel_requests r on r.id=x.id where x.id=$1",[id])).rows[0];
 if(!row)return false;
 if(!row.checkout_id)throw Error("Checkout is still being written");
 if(row.checkout_id!==object.id)return false;
 await settle(p,row,object,cfg);
 return true;
}
export async function recordSignedHotelBlock(transactionId:string,origin=HOTEL_ORIGIN){
 // The shared receiver forwards all signed test refunds; non-hotel IDs are harmless and carry no buyer data.
 const cfg=merchant(origin);const p=origin===HOTEL_ORIGIN?hotelPreviewDb():hotelLiveDb(origin);
 if(!p||!cfg)throw Error("Hotel order database is unavailable");
 if(cfg.mode==="live"){
  const txn=await creem(cfg,"transactions?transaction_id="+encodeURIComponent(transactionId));
  if(txn?.id!==transactionId||txn?.mode!=="prod")throw Error("Refund transaction not confirmed");
  const product=typeof txn.product==="string"?txn.product:txn.product?.id;
  const existing=(await p.query("select 1 from travel_cards.hotel_payments where transaction_id=$1",[transactionId])).rows[0];
  if(product&&product!==cfg.sku&&!existing)return;
 }
 await transaction(p,async client=>{
   await client.query("select pg_advisory_xact_lock(hashtextextended($1,71))",[transactionId]);
   await client.query("insert into travel_cards.hotel_payment_blocks(transaction_id) values($1) on conflict do nothing",[transactionId]);
   await client.query("update travel_cards.hotel_payments set blocked_at=coalesce(blocked_at,now()) where transaction_id=$1",[transactionId]);
 });
}
