import {timingSafeEqual} from "node:crypto";
import {createLiveAdapter} from "./creem-test.mjs";

export const itineraryLiveOrigin="https://www.goeast.ai";
export const itineraryLiveProject="vdmpcrgpvjeuozbalbpt";
const providerRef=/^prod_[A-Za-z0-9]{6,64}$/;
const token=/^[a-f0-9]{64}$/;
const boundary=(origin,v)=>origin===itineraryLiveOrigin&&v.VERCEL_ENV==="production"&&v.VERCEL_GIT_COMMIT_REF==="main"&&
 v.NEXT_PUBLIC_SUPABASE_URL==="https://"+itineraryLiveProject+".supabase.co";
export function itineraryLiveSettings(origin,v=process.env){
 if(!boundary(origin,v))return null;
 const product=v.ITINERARY_LIVE_CREEM_PRODUCT, operator=v.ITINERARY_LIVE_OPERATOR_TOKEN;
 if(!providerRef.test(product??"")||!token.test(operator??"")||
    [v.HOTEL_LIVE_CREEM_PRODUCT,v.ARRIVAL_ORDERS_LIVE_CREEM_PRODUCT,v.ARRIVAL_ORDERS_PRODUCT].includes(product))return null;
 const adapter=createLiveAdapter({enabled:true,product,apiKey:v.ITINERARY_LIVE_CREEM_KEY,secret:v.ITINERARY_LIVE_WEBHOOK_SECRET});
 if(!adapter)return null;
 return {adapter,operator,open:v.ITINERARY_LIVE_OPEN==="yes"};
}
export function itineraryIntakeSmokeSettings(origin,v=process.env,now=Date.now()){
 if(!boundary(origin,v)||v.ITINERARY_LIVE_CREEM_PRODUCT||v.ITINERARY_LIVE_OPEN==="yes"||!token.test(v.ITINERARY_LIVE_OPERATOR_TOKEN??""))return null;
 const m=/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})\|(\d{13})$/.exec(v.ITINERARY_LIVE_SMOKE??"");
 const expiresAt=Number(m?.[2]);
 if(!m||expiresAt<=now||expiresAt>now+3_600_000)return null;
 return {id:m[1],operator:v.ITINERARY_LIVE_OPERATOR_TOKEN,expiresAt};
}
export function itineraryCheckoutSmokeId(req,v=process.env,now=Date.now()){
 const u=new URL(req.url),s=itineraryLiveSettings(u.origin,v);
 if(!s||s.open||req.method!=="POST"||req.headers.get("origin")!==u.origin||u.search||u.pathname!=="/api/travel-cards/itinerary/checkout")return null;
 const m=/^checkout\|([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})\|(\d{13})$/.exec(v.ITINERARY_LIVE_SMOKE??"");
 const expiry=Number(m?.[2]);
 if(!m||expiry<=now||expiry>now+3_600_000)return null;
 const want=Buffer.from("Bearer "+s.operator),got=Buffer.from(req.headers.get("authorization")??"");
 return got.length===want.length&&timingSafeEqual(got,want)?m[1]:null;
}
export function itineraryLivePoolOptions(raw){
 try{
  const u=new URL(raw);
  if(u.protocol!=="postgresql:"||u.port!=="6543"||u.username!=="goeast_itinerary_live_runtime."+itineraryLiveProject||
     u.pathname!=="/postgres"||u.search||u.hash||!u.password||!/^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(u.hostname))return null;
  return {host:u.hostname,port:6543,user:u.username,password:decodeURIComponent(u.password),database:"postgres"};
 }catch{return null;}
}
