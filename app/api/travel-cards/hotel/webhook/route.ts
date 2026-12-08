import {createHmac,timingSafeEqual} from "node:crypto";
import {HOTEL_OFFER,hotelLiveSettings} from "@/lib/hotel-checkout.mjs";
import {isId,providerId} from "@/lib/arrival-order-binding.mjs";
import {acceptSignedHotelCheckout,recordSignedHotelBlock} from "@/lib/hotel-payment-runtime";
export const runtime="nodejs";
export const maxDuration=35;
const json=(status:number,body:Record<string,unknown>)=>Response.json(body,{status,headers:{"cache-control":"no-store","x-robots-tag":"noindex, nofollow"}});
async function raw(request:Request){
 if(!request.body||Number(request.headers.get("content-length")??0)>64_000)return null;
 const stream=request.body.getReader(),chunks:Uint8Array[]=[];
 try{let size=0;for(;;){
  const {done,value}=await stream.read();if(done)return Buffer.concat(chunks);
  size+=value.length;if(size>64_000){await stream.cancel();return null;}chunks.push(value);
 }}finally{stream.releaseLock();}
}
export async function POST(request:Request){
 const url=new URL(request.url),cfg=hotelLiveSettings(url.origin);
 if(!cfg||url.pathname!=="/api/travel-cards/hotel/webhook"||url.search)return json(404,{error:"not found"});
 const signature=request.headers.get("creem-signature")??"";
 if(!/^[0-9a-f]{64}$/i.test(signature))return json(401,{error:"invalid signature"});
 try{
  const bytes=await raw(request);if(!bytes)return json(413,{error:"invalid size"});
  const hmac=createHmac("sha256",cfg.secret!).update(bytes).digest();
  if(!timingSafeEqual(hmac,Buffer.from(signature,"hex")))return json(401,{error:"invalid signature"});
  let event;
  try{event=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{return json(400,{error:"invalid event"});}
  const o=event?.object;
  if(event?.eventType==="checkout.completed"&&o?.mode==="prod"&&
    (typeof o.product==="string"?o.product:o.product?.id)===cfg.sku&&o.metadata?.offer_id===HOTEL_OFFER&&
    o.metadata?.hotel_environment==="live"&&isId(o.metadata.order_id)&&providerId(o.id,"ch_")){
   await acceptSignedHotelCheckout(o,url.origin);return json(200,{received:true});
  }
  if(["refund.created","dispute.created"].includes(event?.eventType)&&providerId(o?.transaction?.id,"tran_")&&
     (o?.mode==="prod"||o?.transaction?.mode==="prod")&&(o.mode==null||o.mode==="prod")&&
     (o.transaction.mode==null||o.transaction.mode==="prod")){
   await recordSignedHotelBlock(o.transaction.id,url.origin);return json(200,{received:true});
  }
  return json(200,{ignored:true});
 }catch{console.warn("[hotel-live-webhook] settlement or notice pending");return json(503,{error:"settlement pending"});}
}
