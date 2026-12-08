import {HOTEL_LIVE_PROJECT,hotelDormantHealthToken,hotelLiveSettings} from "./hotel-checkout.mjs";
import {arrivalPreviewAuthOptions} from "./arrival-preview-auth";
import {SUPABASE_PROD_ROOT_2021_CA} from "./decision-supabase-ca";
import {Pool} from "pg";
import {isId} from "./arrival-order-binding.mjs";
let pool:Pool|undefined;
export function hotelPreviewDb(){
 if(!arrivalPreviewAuthOptions())return null;
 const project=process.env.ARRIVAL_ORDERS_DB_PROJECT;
 // A positive binding guard, not a heuristic: never fall back to the production URL.
 if(project!=="prmwojrejszfdmoqebxb"||!isId(process.env.ARRIVAL_ORDERS_TEST_BUYER))return null;
 if(pool)return pool;
 try{
  const u=new URL(process.env.ARRIVAL_ORDERS_DB_URL??"");
  if(u.protocol!=="postgresql:"||u.port!=="6543"||u.username!=="goeast_arrival_orders_runtime."+project||
     u.pathname!=="/postgres"||u.search||u.hash||!u.password||!/^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(u.hostname))return null;
  pool=new Pool({host:u.hostname,port:6543,user:u.username, password:decodeURIComponent(u.password),database:"postgres",
    ssl:{ca:SUPABASE_PROD_ROOT_2021_CA,rejectUnauthorized:true},max:2,connectionTimeoutMillis:4000,statement_timeout:5000});
  pool.on("error",()=>console.warn("[hotel-preview] idle db connection"));
  return pool;
 }catch{return null;}
}

let livePool:Pool|undefined;
export function hotelLiveDb(origin:string){
 return hotelLiveSettings(origin)?hotelConfiguredLivePool():null;
}
export function hotelDormantHealthDb(origin:string){
 return hotelDormantHealthToken(origin)?hotelConfiguredLivePool():null;
}
function hotelConfiguredLivePool(){
 if(livePool)return livePool;
 try{
  const u=new URL(process.env.HOTEL_LIVE_DB_URL??"");
  if(u.protocol!=="postgresql:"||u.port!=="6543"||u.username!=="goeast_hotel_runtime."+HOTEL_LIVE_PROJECT||
     u.pathname!=="/postgres"||u.search||u.hash||!u.password||!/^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(u.hostname))return null;
  livePool=new Pool({host:u.hostname,port:6543,user:u.username,password:decodeURIComponent(u.password),database:"postgres",
    ssl:{ca:SUPABASE_PROD_ROOT_2021_CA,rejectUnauthorized:true},max:2,connectionTimeoutMillis:4000,statement_timeout:5000});
  livePool.on("error",()=>console.warn("[hotel-live] idle db connection"));
  return livePool;
 }catch{return null;}
}
