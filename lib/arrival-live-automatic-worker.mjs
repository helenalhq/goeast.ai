import {createHash} from "node:crypto";
import {isId,packetTemplate,reportTrip,verifyPacket} from "./arrival-order-binding.mjs";
import {buildVerifiedArrivalReport} from "./arrival-verified-report.mjs";

const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
function canonical(v){
  if(v===null||typeof v==="string"||typeof v==="boolean"||(typeof v==="number"&&Number.isFinite(v)))return JSON.stringify(v);
  if(Array.isArray(v))return "["+v.map(canonical).join(",")+"]";
  if(v&&Object.getPrototypeOf(v)===Object.prototype)
    return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+canonical(v[k])).join(",")+"}";
  throw Error("Unsupported arrival binding value");
}
/** Call only after server side evidence verification, before checkout. */
export function buildLiveDeliveryBinding(evidence,registry){
  return {version:1,evidence,evidenceDigest:sha(canonical({evidence,registry}))};
}

function validated(job,registry,now){
  const seal=job?.verified?.automaticDelivery;
  const evidence=seal?.evidence, at=+now, paid=+new Date(job?.paid_at??NaN);
  if(!isId(job?.id)||!isId(job?.lease)||job.version!==1||seal?.version!==1||!evidence||
    !Array.isArray(job.trip?.preferences)||evidence.airport!==job.trip.airport||evidence.flight!==job.trip.flight||
    evidence.date!==job.trip.date||evidence.terminal!==job.verified.terminal||evidence.localTime!==job.verified.localTime||
    !(Date.parse(evidence.flightCheckedAt)<=paid&&paid<=at&&paid<=+new Date(job.quote_expires)&&
      +new Date(job.quote_expires)<=Date.parse(evidence.expiresAt)&&
      at<Math.min(Date.parse(evidence.expiresAt),+new Date(job.due_at))))return null;
  try{
    if(buildLiveDeliveryBinding(evidence,registry).evidenceDigest!==seal.evidenceDigest)return null;
    const report=buildVerifiedArrivalReport(evidence,registry);
    return report?.hotelName===job.verified.hotel?report:null;
  }catch{return null;}
}

/** Internal worker. Dependencies are supplied by the deployed server, never a buyer or callback payload.
 * @param {{claim:()=>Promise<any>,finish:(job:any,packet:any,pdf:Buffer,png:Buffer)=>Promise<boolean>,render:(job:any,report:any)=>Promise<{pdf:Buffer,png:Buffer}>,registry:any,previousRegistry?:any,now?:()=>Date}} deps
 */
export async function runLiveAutomaticDelivery({claim,finish,render,registry,previousRegistry=null,now=()=>new Date()}){
  const job=await claim();
  if(!job)return "idle";
  const version=job?.verified?.automaticDelivery?.evidence?.registryVersion;
  const pinned=previousRegistry&&version===previousRegistry.version?previousRegistry:registry;
  const report=validated(job,pinned,now());
  if(!report)return "held";
  const {pdf,png}=await render(job,report);
  if(!Buffer.isBuffer(pdf)||!Buffer.isBuffer(png)||!validated(job,pinned,now()))return "held";
  const manifest={orderId:job.id,version:job.version,trip:reportTrip(job),template:packetTemplate(job),
    sha256:{pdf:sha(pdf),png:sha(png)},evidenceDigest:job.verified.automaticDelivery.evidenceDigest};
  if(!verifyPacket(job,manifest,pdf,png))return "held";
  return await finish(job,manifest,pdf,png)?"ready":"not_published";
}
