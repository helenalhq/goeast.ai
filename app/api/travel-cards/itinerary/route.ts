import { after } from "next/server";
import { itineraryIntakeSmokeContext,itineraryLiveContext } from "@/lib/itinerary-preview/live-runtime";
import { itineraryAgentNotice, itineraryTestAdapter } from "@/lib/itinerary-preview/test-runtime";
import { itineraryIntakeSmoke,previewHandler } from "@/lib/itinerary-preview/handler.mjs";
import { itineraryOrigin, itineraryPreviewEnabled, itineraryPreviewBuyer, itineraryPreviewDb, itineraryPreviewOperator } from "@/lib/itinerary-preview/runtime";

export const runtime="nodejs";
export const dynamic="force-dynamic";

function handle(request:Request){
 const origin=new URL(request.url).origin;
 const schedule=(work:()=>Promise<void>)=>after(async()=>{try{await work();}catch{console.warn("[itinerary-live] scheduled notice needs review");}});
 const live=itineraryLiveContext(origin);
 if(live)return previewHandler(request,{...live,schedule});
 const smoke=itineraryIntakeSmokeContext(origin);
 if(smoke)return itineraryIntakeSmoke(request,{...smoke,schedule});
 return previewHandler(request,{
  origin:itineraryPreviewEnabled(origin)?itineraryOrigin:"",
  db:itineraryPreviewDb,
  buyer:itineraryPreviewBuyer,
  operatorToken:itineraryPreviewOperator(request),
  adapter:itineraryTestAdapter(origin),
  notify:itineraryAgentNotice(origin),
  now:()=>new Date().toISOString(),
 });
}

export const GET=handle;
export const POST=handle;
