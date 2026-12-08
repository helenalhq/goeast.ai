import {createHmac,timingSafeEqual} from "node:crypto";
import {HOTEL_OFFER,hotelDormantHealthToken,hotelLiveSettings} from "@/lib/hotel-checkout.mjs";
import {isId,providerId} from "@/lib/arrival-order-binding.mjs";
import {acceptSignedHotelCheckout,recordSignedHotelBlock} from "@/lib/hotel-payment-runtime";
import {recordHotelPaymentException} from "@/lib/hotel-payment-exceptions";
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
 const dormantSecret=hotelDormantHealthToken(url.origin)?process.env.HOTEL_LIVE_WEBHOOK_SECRET:null;
 const secret=cfg?.secret??dormantSecret;
 if(typeof secret!=="string"||!/^[!-~]{24,256}$/.test(secret)||url.pathname!=="/api/travel-cards/hotel/webhook"||url.search)return json(404,{error:"not found"});
 const signature=request.headers.get("creem-signature")??"";
 if(!/^[0-9a-f]{64}$/i.test(signature))return json(401,{error:"invalid signature"});
 try{
  const bytes=await raw(request);if(!bytes)return json(413,{error:"invalid size"});
  const hmac=createHmac("sha256",secret).update(bytes).digest();
  if(!timingSafeEqual(hmac,Buffer.from(signature,"hex")))return json(401,{error:"invalid signature"});
  let event;
  try{event=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes));}catch{return json(400,{error:"invalid event"});}
  const o=event?.object;
  const product=typeof o?.product==="string"?o.product:o?.product?.id;
  if(!cfg){
   // Creem can exercise the signing key with all three production sales gates off.
   // Valid unrelated/store test events never reach order, payment, or email writes.
   if(event?.eventType==="checkout.completed"&&o?.mode==="prod"&&
     (o.metadata?.offer_id===HOTEL_OFFER||
       (providerId(product,"prod_")&&product===process.env.HOTEL_LIVE_CREEM_PRODUCT)))
    return json(503,{error:"hotel settlement disabled"});
   return json(200,{received:true,dryRun:true});
  }
  if(event?.eventType==="checkout.completed"&&o?.mode==="prod"&&product===cfg.sku){
   if(o.metadata?.offer_id!==HOTEL_OFFER||o.metadata?.hotel_environment!=="live"||
      !isId(o.metadata.order_id)||!providerId(o.id,"ch_")){
    // An actual purchase made outside GoEast's order form needs investigation.
    // Don't pretend this signed hotel payment was handled.
    await recordHotelPaymentException(o,url.origin,"unbound");
    console.warn("[hotel-live-webhook] hotel checkout missing order binding");
    return json(503,{error:"order binding missing"});
   }
   let accepted:boolean;
   try{accepted=await acceptSignedHotelCheckout(o,url.origin);}
   catch(e){await recordHotelPaymentException(o,url.origin,"pending");throw e;}
   if(!accepted){
    await recordHotelPaymentException(o,url.origin,"not_found");
    return json(503,{error:"hotel order not found"});
   }
   return json(200,{received:true});
  }
  if(["refund.created","dispute.created"].includes(event?.eventType)&&providerId(o?.transaction?.id,"tran_")&&
     (o?.mode==="prod"||o?.transaction?.mode==="prod")&&(o.mode==null||o.mode==="prod")&&
     (o.transaction.mode==null||o.transaction.mode==="prod")){
   await recordSignedHotelBlock(o.transaction.id,url.origin);return json(200,{received:true});
  }
  return json(200,{ignored:true});
 }catch{console.warn("[hotel-live-webhook] settlement or notice pending");return json(503,{error:"settlement pending"});}
}
