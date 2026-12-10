import { createHash, timingSafeEqual } from "node:crypto";
import { arrivalPreviewAuthOptions, createArrivalPreviewClient } from "@/lib/arrival-preview-auth";
import { hotelPreviewDb } from "@/lib/hotel-preview-db";

export const itineraryOrigin="https://preview.goeast.ai";

export function itineraryPreviewEnabled(origin:string){
 return origin===itineraryOrigin&&process.env.VERCEL_GIT_COMMIT_REF==="develop"&&
  process.env.ITINERARY_PREVIEW_ENABLED==="simulation-only"&&!!arrivalPreviewAuthOptions();
}
export async function itineraryPreviewBuyer(){
 const auth=await createArrivalPreviewClient();
 const user=(await auth?.auth.getUser())?.data.user;
 return user?.id&&user.id===process.env.ARRIVAL_ORDERS_TEST_BUYER?user.id:null;
}
// Shares the established connection to the same isolated Preview database,
// not hotel tables, live secrets, or the hotel SKU.
export const itineraryPreviewDb=hotelPreviewDb;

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
