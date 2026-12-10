import {createLiveAdapter} from "./creem-test.mjs";

export const itineraryLiveOrigin="https://www.goeast.ai";
export const itineraryLiveProject="vdmpcrgpvjeuozbalbpt";
const providerRef=/^prod_[A-Za-z0-9]{6,64}$/;
const token=/^[a-f0-9]{64}$/;
export function itineraryLiveSettings(origin,v=process.env){
 if(origin!==itineraryLiveOrigin||v.VERCEL_ENV!=="production"||v.VERCEL_GIT_COMMIT_REF!=="main"||
    v.NEXT_PUBLIC_SUPABASE_URL!=="https://"+itineraryLiveProject+".supabase.co")return null;
 const product=v.ITINERARY_LIVE_CREEM_PRODUCT, operator=v.ITINERARY_LIVE_OPERATOR_TOKEN;
 if(!providerRef.test(product??"")||!token.test(operator??"")||
    [v.HOTEL_LIVE_CREEM_PRODUCT,v.ARRIVAL_ORDERS_LIVE_CREEM_PRODUCT,v.ARRIVAL_ORDERS_PRODUCT].includes(product))return null;
 const adapter=createLiveAdapter({enabled:true,product,apiKey:v.ITINERARY_LIVE_CREEM_KEY,secret:v.ITINERARY_LIVE_WEBHOOK_SECRET});
 if(!adapter)return null;
 return {adapter,operator,open:v.ITINERARY_LIVE_OPEN==="yes"};
}
export function itineraryLivePoolOptions(raw){
 try{
  const u=new URL(raw);
  if(u.protocol!=="postgresql:"||u.port!=="6543"||u.username!=="goeast_itinerary_live_runtime."+itineraryLiveProject||
     u.pathname!=="/postgres"||u.search||u.hash||!u.password||!/^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(u.hostname))return null;
  return {host:u.hostname,port:6543,user:u.username,password:decodeURIComponent(u.password),database:"postgres"};
 }catch{return null;}
}
