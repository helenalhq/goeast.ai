import { itineraryAgentNotice, itineraryTestAdapter } from "@/lib/itinerary-preview/test-runtime";
import { previewHandler } from "@/lib/itinerary-preview/handler.mjs";
import { itineraryOrigin, itineraryPreviewEnabled, itineraryPreviewBuyer, itineraryPreviewDb, itineraryPreviewOperator } from "@/lib/itinerary-preview/runtime";

export const runtime="nodejs";
export const dynamic="force-dynamic";

function handle(request:Request){
 const origin=new URL(request.url).origin;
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
