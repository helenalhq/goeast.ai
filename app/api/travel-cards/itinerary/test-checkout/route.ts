import { handleItineraryTestGateway } from "@/lib/itinerary-preview/test-runtime";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export function POST(req:Request){return handleItineraryTestGateway(req);}
