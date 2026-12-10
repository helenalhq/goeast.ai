import type {Pool} from "pg";
import {timingSafeEqual} from "node:crypto";
import {isId,providerId} from "./arrival-order-binding.mjs";
import {HOTEL_LIVE_ORIGIN,hotelDormantHealthToken,hotelLiveSettings} from "./hotel-checkout.mjs";
import {hotelLiveDb} from "./hotel-preview-db";

type Merchant=NonNullable<ReturnType<typeof hotelLiveSettings>>;
type Reason="unbound"|"not_found"|"pending";
type Incident={checkout_id:string;provider_order:string;reason:Reason};
const unsettled=`not exists(select 1 from travel_cards.hotel_payments p
 where p.checkout_id=e.checkout_id and p.provider_order=e.provider_order
 and (p.notice_id is not null or p.blocked_at is not null))`;
const awaiting=`from travel_cards.hotel_payment_exceptions e where e.notice_id is null
 and e.opened_at>now()-interval '20 hours' and ${unsettled}`;
export const hotelExceptionHealth=`
 with review as (
   select e.checkout_id,e.notice_id::text from travel_cards.hotel_payment_exceptions e where ${unsettled}
   union all
   select p.checkout_id,p.notice_id from travel_cards.hotel_payments p
    where p.late_payment_at is not null and p.blocked_at is null
 )
 select count(distinct checkout_id)::int as "unresolvedPayments",
 (count(distinct checkout_id) filter(where notice_id is null))::int as "missingExceptionNotices"
 from review`;

async function notify(db:Pool,cfg:Merchant,incident:Incident){
 const key="goeast-hotel-live-exception-"+incident.checkout_id;
 // The payload and key must remain stable across retries, including the
 // case where Resend accepted delivery but the database write failed.
 const mail=await fetch("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(5000),
  headers:{authorization:"Bearer "+cfg.resend,"content-type":"application/json","idempotency-key":key},
  body:JSON.stringify({from:cfg.from,to:[cfg.to],subject:"[GoEast Hotel Card] Payment needs review "+incident.checkout_id,
   text:"Creem reported a completed hotel checkout that GoEast could not reconcile. Verify "+incident.checkout_id+" in the live merchant dashboard. This is not a fulfillment, refund, or customer contact authorization."})});
 if(!mail.ok)throw Error("Hotel exception notice pending");
 const receipt=(await mail.json()).id;
 if(!isId(receipt))throw Error("Hotel exception notice receipt missing");
 await db.query("update travel_cards.hotel_payment_exceptions set notice_id=$2 where checkout_id=$1 and notice_id is null",[incident.checkout_id,receipt]);
}

// Called only after the live webhook has verified the raw signature and SKU.
export async function recordHotelPaymentException(
 object:{id?:string;status?:string;order?:{id?:string;status?:string;product?:string|{id?:string}}},
 origin:string,reason:Reason
){
 const cfg=hotelLiveSettings(origin);
 if(!cfg||object.status!=="completed"||object.order?.status!=="paid"||
  (typeof object.order.product==="string"?object.order.product:object.order.product?.id)!==cfg.sku||
  !providerId(object.id,"ch_")||!providerId(object.order.id,"ord_"))return;
 const db=hotelLiveDb(origin);if(!db)throw Error("Hotel exception outbox unavailable");
 await db.query(`insert into travel_cards.hotel_payment_exceptions(checkout_id,provider_order,reason)
  values($1,$2,$3) on conflict(checkout_id) do nothing`,[object.id,object.order.id,reason]);
 const row=(await db.query<Incident>("select e.checkout_id "+awaiting+" and e.checkout_id=$1",[object.id])).rows[0];
 if(row)await notify(db,cfg,row);
}

export async function hotelExceptionNoticeTick(req:Request){
 const url=new URL(req.url),secret=process.env.CRON_SECRET??"",host=process.env.VERCEL_URL??"";
 const auth=Buffer.from(req.headers.get("authorization")??""),expected=Buffer.from("Bearer "+secret);
 const expectedHost=/^[a-z0-9-]+\.vercel\.app$/.test(host)?"https://"+host:null;
 const json=(v:unknown,status=200)=>Response.json(v,{status,headers:{"cache-control":"no-store"}});
 if(process.env.VERCEL_ENV!=="production"||
  (url.origin!==HOTEL_LIVE_ORIGIN&&url.origin!==expectedHost)||url.pathname!=="/api/internal/hotel-payment-notices"||url.search||
  secret.length<32||auth.length!==expected.length||!timingSafeEqual(auth,expected))return json({error:"not found"},404);
 const cfg=hotelLiveSettings(HOTEL_LIVE_ORIGIN);
 if(!cfg)return hotelDormantHealthToken(HOTEL_LIVE_ORIGIN)
  ?json({standby:true}):json({error:"notice service unavailable"},503);
 const db=hotelLiveDb(HOTEL_LIVE_ORIGIN);
 if(!db)return json({error:"notice service unavailable"},503);
 try {
  const incidents=(await db.query<Incident>("select e.checkout_id "+awaiting+" order by e.opened_at limit 8")).rows;
  const results=await Promise.allSettled(incidents.map(i=>notify(db,cfg,i)));
  const accepted=results.filter(r=>r.status==="fulfilled").length;
  return json({attempted:results.length,accepted},accepted===results.length?200:503);
 }catch{console.warn("[hotel-exception] outbox unavailable");return json({error:"notice service unavailable"},503);}
}
