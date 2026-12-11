import {Pool} from "pg";
import {createClient} from "@/lib/supabase/server";
import {SUPABASE_PROD_ROOT_2021_CA} from "@/lib/decision-supabase-ca";
import {createLiveNotice} from "./agent-notice.mjs";
import {itineraryLiveSettings,itineraryLivePoolOptions,itineraryIntakeSmokeSettings,itineraryCheckoutSmokeId} from "./live-settings.mjs";
import {testGatewayHandler} from "./creem-test.mjs";

let livePool:Pool|undefined;
function liveDb(){
 const options=itineraryLivePoolOptions(process.env.ITINERARY_LIVE_DB_URL);
 if(!options)return null;
 if(!livePool){
  livePool=new Pool({...options,ssl:{ca:SUPABASE_PROD_ROOT_2021_CA,rejectUnauthorized:true},max:2,
   connectionTimeoutMillis:4500,statement_timeout:5000,query_timeout:6000});
  livePool.on("error",()=>console.warn("[itinerary-live] database connection unavailable"));
 }
 const pool=livePool;
 // The shared contract has one fully qualified table. No dynamic identifiers
 // from a request; this static translation never points at a Preview schema.
 return {query:(sql:string,params:unknown[]=[])=>{
  const check=sql.match(/itinerary_preview\.requests\b/g);
  if(!check?.length)throw Error("Itinerary query scope unexpected");
  return pool.query(sql.replaceAll("itinerary_preview.requests","itinerary_live.requests"),params);
 }};
}
export async function itineraryLiveBuyer(){
 const auth=await createClient();
 const user=(await auth.auth.getUser()).data.user;
 return user?.email_confirmed_at?user.id:null;
}
export function itineraryLiveContext(origin:string){
 const s=itineraryLiveSettings(origin);
 if(!s)return null;
 const p=liveDb();if(!p)return null;
 const notice=createLiveNotice({key:process.env.ITINERARY_LIVE_NOTICE_KEY})??undefined;
 return {origin,db:()=>p,buyer:itineraryLiveBuyer,operatorToken:s.operator,
  adapter:s.adapter,notify:notice,intakeOpen:s.open&&Boolean(notice),now:()=>new Date().toISOString()};
}
export function itineraryIntakeSmokeContext(origin:string){
 const s=itineraryIntakeSmokeSettings(origin,process.env);
 if(!s)return null;
 const notify=createLiveNotice({key:process.env.ITINERARY_LIVE_NOTICE_KEY});
 if(!notify)return null;
 return {...s,origin,db:liveDb,notify,now:()=>new Date().toISOString()};
}
export function itineraryLiveCheckout(req:Request){
 const ctx=itineraryLiveContext(new URL(req.url).origin);
 if(!ctx)return new Response(null,{status:404});
 const smokeId=itineraryCheckoutSmokeId(req,process.env);
 return testGatewayHandler(req,smokeId?{...ctx,checkoutSmokeId:smokeId}:ctx);
}
