import {isSyntheticArrivalTestTrip} from "./arrival-auto-test-fixture.mjs";
import {providerId} from "./arrival-order-binding.mjs";
// No cache, no host inference and no write path.
export const ARRIVAL_AUTO_PREVIEW_DB="prmwojrejszfdmoqebxb";
export const ARRIVAL_AUTO_PREVIEW_ORIGIN="https://preview.goeast.ai";
const EXTERNAL_LIMIT=4_000_000;
const headers={"cache-control":"private, no-store","x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow","referrer-policy":"no-referrer"};
const idPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export function allowAutomaticPreview(env) {
  return env.VERCEL_ENV==="preview"&&env.ARRIVAL_ORDERS_MODE==="test"&&(env.ARRIVAL_AUTO_PREVIEW_READ===undefined||env.ARRIVAL_AUTO_PREVIEW_READ==="yes")&&
    env.ARRIVAL_ORDERS_DB_PROJECT===ARRIVAL_AUTO_PREVIEW_DB&&env.ARRIVAL_ORDERS_ORIGIN===ARRIVAL_AUTO_PREVIEW_ORIGIN;
}
// The independent QA buyer can exercise several cities on the same day
// without weakening the five-submission limit for any live customer.
export function arrivalIntakeLimit(config,owner,env){
  return allowAutomaticPreview(env)&&config?.mode==="test"&&config.origin===ARRIVAL_AUTO_PREVIEW_ORIGIN&&
    config.product==="prod_6mUIh9LkfcmjyuSLmfByO"&&idPattern.test(owner??"")&&owner===config.testBuyer?8:5;
}
const json=(body,status=200)=>Response.json(body,{headers,status});
/** A bound checkout does not prove that money moved. This read never starts a checkout or settlement. */
export async function previewConfirmationStatus(db,id,owner){
  const {rows:[row]}=await db.query(
    `SELECT id,owner_id,version,trip,verified,checkout_id,quote_expires FROM arrival_orders.orders
     WHERE id=$1 AND owner_id=$2 AND product='prod_6mUIh9LkfcmjyuSLmfByO' AND state='quoted'
     AND checkout_id IS NOT NULL AND checkout_started_at IS NOT NULL AND transaction_id IS NULL
     AND quote_expires + interval '1 hour' > now()`,[id,owner]);
  if(!row||!providerId(row.checkout_id,"ch_"))return null;
  const {hasBoundPreviewOrderEvidence}=await import("./arrival-preview-evidence-packet.mjs");
  const eligible=isSyntheticArrivalTestTrip(row.trip,row.verified?.terminal)||hasBoundPreviewOrderEvidence(row);
  return eligible?{state:"awaiting_payment_confirmation"}:null;
}

/** Owner-scoped tombstone, independent of artifact/job retention. */
export async function automaticPreviewStatus(db,store,id,owner,confirmationEnabled=false){
  const {rows:[revocation]}=await db.query(
    `SELECT CASE WHEN o.state='held' OR (o.paid_at>o.quote_expires OR o.paid_at>=o.due_at) THEN 'payment_review'
                 WHEN b.reason='refund.created' THEN 'refunded' ELSE 'unavailable' END AS state
     FROM arrival_orders.orders o
     LEFT JOIN arrival_orders.blocks b ON b.transaction_id=o.transaction_id
     WHERE o.id=$1 AND o.owner_id=$2 AND (o.state='revoked' OR
       (o.state='held' AND o.transaction_id IS NOT NULL AND (o.paid_at>o.quote_expires OR o.paid_at>=o.due_at)))`,[id,owner]);
  if(revocation)return {state:revocation.state};
  const existing=await store.status(id,owner);
  return existing??(confirmationEnabled?previewConfirmationStatus(db,id,owner):null);
}
/** @param {Request} req
 * @param {{origin:string,owner:string|null,store:{status:(id:string,owner:string)=>Promise<{state:string,deadline?:string}|null>,download:(id:string,owner:string,type:string)=>Promise<Buffer|null>}}} options
 */
export async function automaticPreviewRead(req,{origin,owner,store}){
  const url=new URL(req.url);
  if(url.origin!==origin) return json({error:"Not found"},404);
  if(req.method!=="GET") return json({error:"Method not allowed"},405);
  if(!owner) return json({error:"Sign in required"},401);
  const id=url.searchParams.get("id"), file=url.searchParams.get("file");
  if(!id||!idPattern.test(id)||url.searchParams.getAll("id").length!==1||url.searchParams.getAll("file").length>1||
     (file!==null&&file!=="pdf"&&file!=="png")) return json({error:"Not found"},404);
  if(!file){
    const result=await store.status(id,owner);
    return result?json({state:result.state,deadline:result.deadline}):json({error:"Not found"},404);
  }
  const bytes=await store.download(id,owner,file);
  if(!bytes) return json({error:"Not found"},404);
  if(bytes.length>EXTERNAL_LIMIT) return json({error:"File not available"},503);
  return new Response(new Uint8Array(bytes),{headers:{...headers,
    "content-type":file==="pdf"?"application/pdf":"image/png",
    "content-disposition":file==="pdf"?'attachment; filename="GoEast-QA-Arrival-Plan.pdf"':'attachment; filename="GoEast-QA-Address.png"'}});
}
