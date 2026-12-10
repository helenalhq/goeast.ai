import { createHash, timingSafeEqual } from "node:crypto";
import { arrivalPreviewAuthOptions, createArrivalPreviewClient } from "@/lib/arrival-preview-auth";
import { Pool } from "pg";
import { SUPABASE_PROD_ROOT_2021_CA } from "@/lib/decision-supabase-ca";

export const itineraryOrigin="https://preview.goeast.ai";

export function itineraryPreviewEnabled(origin:string){
 return origin===itineraryOrigin&&process.env.VERCEL_GIT_COMMIT_REF==="develop"&&
  ["simulation-only","creem-test"].includes(process.env.ITINERARY_PREVIEW_ENABLED??"")&&!!arrivalPreviewAuthOptions();
}
export async function itineraryPreviewBuyer(){
 const auth=await createArrivalPreviewClient();
 const user=(await auth?.auth.getUser())?.data.user;
 return user?.id&&user.id===process.env.ARRIVAL_ORDERS_TEST_BUYER?user.id:null;
}
let pool:Pool|undefined;
// The same isolated Preview database, but a dedicated login which cannot touch
// Arrival or Hotel. No fallback to an expired shared login or a live DSN.
export function itineraryPreviewDb(){
 if(!itineraryPreviewEnabled(itineraryOrigin))return null;
 if(pool)return pool;
 try{
  const u=new URL(process.env.ITINERARY_PREVIEW_DB_URL??"");
  if(u.protocol!=="postgresql:"||u.port!=="6543"||
     u.username!=="goeast_itinerary_preview_runtime.prmwojrejszfdmoqebxb"||
     u.hostname!=="aws-0-ap-northeast-1.pooler.supabase.com"||
     u.pathname!=="/postgres"||u.search||u.hash||!u.password)return null;
  pool=new Pool({host:u.hostname,port:6543,user:u.username,password:decodeURIComponent(u.password),database:"postgres",
    ssl:{ca:SUPABASE_PROD_ROOT_2021_CA,rejectUnauthorized:true},max:2,connectionTimeoutMillis:4000,query_timeout:5000});
  pool.on("error",()=>console.warn("[itinerary-preview] idle database connection"));
  return pool;
 }catch{return null;}
}

export function itineraryPreviewOperator(req:Request){
 const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.get("authorization")??"")?.[1];
 const value=process.env.ITINERARY_PREVIEW_OPERATOR_GRANT;
 const now=Date.now();
 if(!token||!value||value.length>200)return undefined;
 try{
  const {digest,expires}=JSON.parse(value) as {digest?:string;expires?:number};
  if(!expires||!Number.isSafeInteger(expires)||expires<=now||expires>now+14_400_000||
    typeof digest!=="string"||!(/^[a-f0-9]{64}$/).test(digest))return undefined;
  return timingSafeEqual(createHash("sha256").update(token).digest(),Buffer.from(digest,"hex"))?token:undefined;
 }catch{return undefined;}
}
