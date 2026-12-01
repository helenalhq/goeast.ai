import {isSyntheticArrivalTestTrip} from "./arrival-auto-test-fixture.mjs";
import { checkServerIdentity } from "node:tls";
import { ARRIVAL_AUTO_PREVIEW_DB,allowAutomaticPreview } from "./arrival-auto-preview-http.mjs";
import { arrivalPreviewRecipe, ARRIVAL_PREVIEW_FIXTURES } from "./arrival-auto-fixture.mjs";
import { ArrivalDelivery } from "./arrival-auto-delivery.mjs";
import { renderArrivalPreviewRecipe } from "./arrival-auto-renderer.mjs";
import { runArrivalPreviewJob } from "./arrival-auto-worker.mjs";
import { dispatchArrivalPreviewCompletion } from "./arrival-auto-completion-notice.mjs";

const idPattern=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const prefs=new Set(["no_mobile_data","no_mobile_payments","extra_luggage"]);
const readiness=env=>process.env.VERCEL_ENV!=="production"&&allowAutomaticPreview(env)&&env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT==="yes";

export function previewWorkerConnection(env){
  if(!readiness(env)) return null;
  try{
    const dsn=new URL(env.ARRIVAL_AUTO_PREVIEW_WORKER_DB_URL);
    if(dsn.protocol!=="postgresql:"||dsn.username!=="goeast_arrival_preview_worker."+ARRIVAL_AUTO_PREVIEW_DB||
       !dsn.password||!/^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(dsn.hostname)||
       dsn.port!=="6543"||dsn.pathname!=="/postgres"||dsn.search||dsn.hash) return null;
    return {host:dsn.hostname,port:6543,user:dsn.username,password:decodeURIComponent(dsn.password),database:"postgres",checkServerIdentity};
  }catch{return null;}
}

export function makeSettledQAPacket(orderId,trip){
  if(!idPattern.test(orderId)||!trip||!isSyntheticArrivalTestTrip({...trip,airport:trip.airport??"PVG"},trip.terminal)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(trip.localTime)||
    !/^\d{4}-\d{2}-\d{2}$/.test(trip.date)||!Array.isArray(trip.preferences)||trip.preferences.some(p=>!prefs.has(p)))return null;
  const daxing=trip.airport==="PKX";
  const {recipe}=arrivalPreviewRecipe(ARRIVAL_PREVIEW_FIXTURES.find(f=>f.airport===(daxing?"PKX":"PVG")).orderId);
  return {...recipe,orderId,
    trip:{...(daxing?{airport:"PKX"}:{}),date:trip.date,flight:trip.flight,hotel:trip.hotel,terminal:trip.terminal,localTime:trip.localTime,preferences:trip.preferences},
    boundary:"Fictional itinerary and address. Creem Test settlement only; not a travel recommendation.",
    preferencePlans:Object.fromEntries(trip.preferences.map(p=>[p,"QA only: verify the report displays this selected travel constraint."])),
  };
}

export async function runSettledArrivalPreview({db,settings,env=process.env,fetchImpl=fetch,clock=()=>new Date(),renderRecipe=renderArrivalPreviewRecipe}){
  if(!readiness(env))throw Error("Not the authorized GoEast Preview environment");
  const jobs=new ArrivalDelivery(db,"preview");
  const generation=await runArrivalPreviewJob({jobs,clock,render:async(id)=>{
    const row=await jobs.readSettledQATrip(id);
    return renderRecipe(id,{env,lookup:()=>makeSettledQAPacket(id,row)});
  }});
  const notice=await dispatchArrivalPreviewCompletion({jobs,settings,env,fetchImpl,clock});
  return {generation,notice};
}
