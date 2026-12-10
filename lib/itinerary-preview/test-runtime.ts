import { createAgentNotice } from "./agent-notice.mjs";
import { createTestAdapter, testGatewayHandler } from "./creem-test.mjs";
import { itineraryOrigin, itineraryPreviewEnabled, itineraryPreviewBuyer, itineraryPreviewDb } from "./runtime";

export function itineraryTestAdapter(origin:string){
 if(!itineraryPreviewEnabled(origin)||process.env.ITINERARY_PREVIEW_ENABLED!=="creem-test"||
  process.env.ITINERARY_CREEM_TEST_PRODUCT===process.env.ARRIVAL_ORDERS_PRODUCT)return null;
 return createTestAdapter({enabled:true,product:process.env.ITINERARY_CREEM_TEST_PRODUCT,
  apiKey:process.env.ITINERARY_CREEM_TEST_KEY,secret:process.env.ITINERARY_CREEM_TEST_WEBHOOK_SECRET});
}
export function itineraryAgentNotice(origin:string){
 if(!itineraryTestAdapter(origin))return undefined;
 return createAgentNotice({order:process.env.ITINERARY_PREVIEW_AGENT_ORDER,key:process.env.RESEND_API_KEY})??undefined;
}
export function handleItineraryTestGateway(req:Request,schedule?:(work:()=>Promise<void>)=>void){
 const origin=new URL(req.url).origin;
 return testGatewayHandler(req,{origin:origin===itineraryOrigin?origin:"",
  adapter:itineraryTestAdapter(origin),db:itineraryPreviewDb,buyer:itineraryPreviewBuyer,
  now:()=>new Date().toISOString(),schedule,notify:itineraryAgentNotice(origin)});
}
