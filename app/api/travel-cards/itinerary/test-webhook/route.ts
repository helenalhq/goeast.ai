import { after } from "next/server";
import { handleItineraryTestGateway } from "@/lib/itinerary-preview/test-runtime";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export function POST(req:Request){
 return handleItineraryTestGateway(req,work=>after(async()=>{
  try{await work();}catch{console.warn("[itinerary-preview] exact Test fulfillment requires retry");}
 }));
}
