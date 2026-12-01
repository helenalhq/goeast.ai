import { Pool } from "pg";
import {createFlightByteLookup} from "./arrival-flightbyte-adapter.mjs";
import { ArrivalDelivery } from "./arrival-auto-delivery.mjs";
import { previewWorkerConnection } from "./arrival-auto-online-worker.mjs";
import { dispatchArrivalPreviewCompletion, dispatchArrivalPreviewTimeout } from "./arrival-auto-completion-notice.mjs";
import { runArrivalPreviewJob } from "./arrival-auto-worker.mjs";
import { renderVercelArrivalQA, renderVercelArrivalBoundPreview } from "./arrival-vercel-renderer.mjs";
import { SUPABASE_PROD_ROOT_2021_CA } from "./decision-supabase-ca";
import { arrivalNoticeSettings } from "./arrival-live-release";

let pool:Pool|undefined;
function worker(origin:string){
  const env=process.env;
  const conn=previewWorkerConnection(env),settings=arrivalNoticeSettings("test",origin,env);
  if(!conn||!settings) return null;
  const {checkServerIdentity,...connection}=conn;
  if(!pool){
    pool=new Pool({...connection,ssl:{ca:SUPABASE_PROD_ROOT_2021_CA,rejectUnauthorized:true,checkServerIdentity},
      max:2,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7500});
    pool.on("error",()=>console.warn("[arrival-auto-preview] idle worker connection"));
  }
  return {pool,env,settings};
}

export async function probeVercelFlightByte(origin:string,q:{flight:string;airport:string;arrivalDate:string}){
  const runtime=worker(origin);
  if(!runtime)return {kind:"hold",reason:"source_unavailable"};
  return createFlightByteLookup({key:runtime.env.ARRIVAL_FLIGHTBYTE_PREVIEW_KEY,reserve:async()=>{
    const {rows:[r]}=await runtime.pool.query("select arrival_auto_preview.reserve_flightbyte_probe() as allowed");
    return r?.allowed===true;
  }})(q);
}

/** Read-only connectivity and renderer probe, only for the configured QA account. */
export async function probeVercelArrivalQA(origin:string){
  const runtime=worker(origin);
  if(!runtime)return false;
  const {pool,env}=runtime;
  await pool.query("select order_id,state,notice_receipt from arrival_auto_preview.jobs limit 0");
  const id="10000000-0000-4000-8000-000000000001";
  const result=await renderVercelArrivalQA(id,{env,trip:{date:"2026-12-04",flight:"ZZ0001",hotel:"GOEAST INTERNAL QA - NOT A CUSTOMER",
    terminal:"T1",localTime:"17:05",preferences:[]}});
  return result.pdf.data.length>1000&&result.png.data.length>5000;
}

/** Called only from the existing signed Test settlement handler. */
export async function advanceVercelArrivalQA(id:string,origin:string){
  const runtime=worker(origin);
  if(!runtime)return false;
  const {pool,env,settings}=runtime;
  const store=new ArrivalDelivery(pool,"preview");
  const start=await store.deliveryOutcome(id);
  if(!start||start.state==="timed_out"||start.accepted)return true;
  await work(store,env,settings,id);
  const end=await store.deliveryOutcome(id);
  return !end||end.state==="timed_out"||end.accepted;
}

/** Independent Preview recovery. One consumed token gates a bounded Test-only sweep. */
export async function recoverVercelArrivalQA(origin:string,token:string){
  const runtime=worker(origin);
  if(!runtime) throw new Error("Preview worker unavailable");
  const {pool,env,settings}=runtime;
  const {rows:[row]}=await pool.query("select arrival_auto_preview.consume_recovery_token($1) as allowed",[token]);
  if(row?.allowed!==true)return false;
  let recovered=false;
  try{
    const {reconcileBoundArrivalPreviewPayment}=await import("./arrival-orders-runtime");
    recovered=await reconcileBoundArrivalPreviewPayment(origin);
  }catch{console.warn("[arrival-auto-preview] Test payment reconciliation pending");}
  // Only a recently settled real Test charge is polled; synthetic scheduler fixtures are excluded.
  // Don't block the rescued buyer's generation on a second provider lookup in this sweep.
  if(!recovered)try{
    const {rows:[candidate]}=await pool.query(`with next as (
      select order_id from arrival_auto_preview.jobs
      where event_id~'^tran_[A-Za-z0-9]+$' and paid_at>now()-interval '24 hours'
        and (refund_checked_at is null or refund_checked_at<=now()-interval '5 minutes')
      order by refund_checked_at nulls first,paid_at,order_id limit 1 for update skip locked
    ) update arrival_auto_preview.jobs j set refund_checked_at=now()
      from next n where j.order_id=n.order_id returning j.order_id,j.event_id`);
    if(candidate){
      const {reconcileArrivalPreviewRefund}=await import("./arrival-orders-runtime");
      await reconcileArrivalPreviewRefund(candidate.order_id,candidate.event_id);
    }
  }catch{console.warn("[arrival-auto-preview] Test refund reconciliation pending");}
  const store=new ArrivalDelivery(pool,"preview");
  await work(store,env,settings,null);
  await dispatchArrivalPreviewTimeout({jobs:{
    claimTimeoutNotice:store.claimTimeoutNotice.bind(store),
    recordTimeoutNotice:store.recordTimeoutNotice.bind(store),
  },settings,env});
  return true;
}

async function work(store:ArrivalDelivery,env:NodeJS.ProcessEnv,settings:NonNullable<ReturnType<typeof arrivalNoticeSettings>>,id:string|null){
  await runArrivalPreviewJob({
    jobs:{expire:(now:Date)=>store.expire(now,id),claim:(now:Date)=>store.claim(now,id),complete:store.complete.bind(store)},
    render:async(claimed:string)=>{
      const trip=await store.readSettledQATrip(claimed);
      return trip?.evidence ? renderVercelArrivalBoundPreview(claimed,{env,bound:trip}) : renderVercelArrivalQA(claimed,{env,trip});
    },
  });
  await dispatchArrivalPreviewCompletion({jobs:{
    claimCompletionNotice:(now:Date)=>store.claimCompletionNotice(now,id),
    recordCompletionNotice:store.recordCompletionNotice.bind(store),
  },settings,env});
}
