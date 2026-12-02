import {createHash} from "node:crypto";
import {allowAutomaticPreview} from "./arrival-auto-preview-http.mjs";
import {previewArrivalProfiles} from "./arrival-preview-ground-profiles.mjs";
import {isId,providerId,validateQuote,classifyVerifiedCharge} from "./arrival-order-binding.mjs";

const tag="arrival-preview-evidence-v1", sku="prod_6mUIh9LkfcmjyuSLmfByO";
const clockTime=v=>+new Date(v??"");
const canonical=v=>v&&typeof v==="object"?(Array.isArray(v)?v.map(canonical):
  Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]))):v;
const hash=v=>createHash("sha256").update(JSON.stringify(canonical(v))).digest("hex");
const preview=env=>process.env.VERCEL_ENV!=="production"&&allowAutomaticPreview(env)&&env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT==="yes";
const owned=(row,cfg)=>cfg?.mode==="test"&&cfg.origin==="https://preview.goeast.ai"&&cfg.product===sku&&row?.product===sku&&
  isId(row.id)&&isId(cfg.testBuyer)&&row.owner_id===cfg.testBuyer&&row.version===1;
const source=(url,origin)=>{try{const u=new URL(url);return u.origin===origin&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}};
const rawDate=d=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d);
const hhmm=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const prefs=new Set(["no_mobile_data","no_mobile_payments","extra_luggage"]);

function validFacts(f){
  // The renderer and Chinese font subset are still enabled only for this PVG
  // profile. Recognizing a CAN hotel must not authorize sealing or settlement.
  const p=previewArrivalProfiles["marriott-shatr"];
  return f?.airport===p.airport&&f.terminal===p.route.terminal&&hhmm(f.localTime)&&rawDate(f.date)&&
    /^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(f.flight??"")&&f.hotelBranchId===p.id&&
    f.cnAddress===p.cnAddress&&f.cnName===p.cnName&&
    f.pickupId===p.route.pickupId&&f.hotelSource===p.hotelSource.url&&
    f.transportSource===p.route.source.url&&source(f.flightSource,"https://flightbyte.dev")&&
    Number.isFinite(clockTime(f.checkedAt))&&Array.isArray(f.preferences)&&f.preferences.every(p=>prefs.has(p));
}
function validSeal(s){
  if(!s||!isId(s.orderId)||!isId(s.ownerId)||s.version!==1||s.kind!==tag||
    !validFacts(s.facts)||!/^[0-9a-f]{64}$/.test(s.tripDigest??"")||!Number.isFinite(clockTime(s.expiresAt))||
    clockTime(s.expiresAt)>clockTime(s.facts.checkedAt)+900_000)return false;
  const {digest,...data}=s;
  return digest===hash(data);
}

/** Build a sealed server-owned packet; the caller must supply the results from its source check, never a client payload. */
export function bindPreviewEvidence(row,result,cfg,env,now=new Date()){
  if(!preview(env)||!owned(row,cfg)||row.state!=="submitted"||result?.state!=="evidence_verified")return null;
  const t=row.trip, a=result.arrival,h=result.hotel,tr=result.transport;
  if(!t||!a||!h||!tr||!result.sources)return null;
  const facts={airport:t.airport,date:t.date,flight:t.flight,preferences:Array.isArray(t.preferences)?[...t.preferences]:null,terminal:a.terminal,localTime:a.localTime,
    checkedAt:a.checkedAt,hotelBranchId:h.branchId,cnName:h.name,cnAddress:h.cnAddress,pickupId:tr.pickupId,
    flightSource:"https://flightbyte.dev/docs/flights",hotelSource:result.sources.hotel,transportSource:result.sources.transport};
  if(!validFacts(facts)||+now-clockTime(facts.checkedAt)<0||+now-clockTime(facts.checkedAt)>900_000)return null;
  const expires=Math.min(+now+600_000,clockTime(facts.checkedAt)+900_000);
  const quote=validateQuote(row,{hotel:t.hotel,terminal:facts.terminal,airport:facts.airport,localTime:facts.localTime,
    quoteExpires:expires,dueAt:expires+30*60_000},now);
  if(!quote)return null;
  const data={kind:tag,orderId:row.id,ownerId:row.owner_id,version:row.version,tripDigest:hash(t),expiresAt:quote.quoteExpires,facts};
  const evidence={...data,digest:hash(data)};
  return {quoteExpires:quote.quoteExpires,dueAt:quote.dueAt,verified:{airport:facts.airport,hotel:t.hotel,
    terminal:facts.terminal,localTime:facts.localTime,arrivalEvidence:evidence}};
}

/** Validate merchant-confirmed Test settlement against the stored order and its bound snapshot. */
export function checkPreviewEvidenceSettlement(row,checkout,tx,cfg,env){
  const s=row?.verified?.arrivalEvidence;
  if(!preview(env)||!owned(row,cfg)||row.state!=="quoted"||!validSeal(s)||s.orderId!==row.id||s.ownerId!==row.owner_id||
    s.version!==row.version||s.tripDigest!==hash(row.trip)||clockTime(s.expiresAt)!==clockTime(row.quote_expires)||
    row.verified.terminal!==s.facts.terminal||row.verified.localTime!==s.facts.localTime||
    checkout?.metadata?.arrival_evidence_sha256!==s.digest||checkout.request_id!==row.id)return null;
  const charge=classifyVerifiedCharge(row,checkout,tx,cfg);
  if(!charge||clockTime(charge.payment.paidAt)<clockTime(s.facts.checkedAt))return null;
  const paid=charge.payment;
  return {evidence:s,payment:{mode:"test",orderId:row.id,checkoutId:row.checkout_id,transactionId:paid.transaction,
    paidAt:paid.paidAt,evidenceDigest:s.digest}};
}

/** Consume only DB-owned settled data, not a network response or an HTTP body. */
export function readPreviewEvidencePacket(orderId,bound,env){
  const {evidence:s,payment:p}=bound??{};
  if(!preview(env)||!validSeal(s)||s.orderId!==orderId||p?.orderId!==orderId||p.mode!=="test"||
    p.evidenceDigest!==s.digest||!providerId(p.checkoutId,"ch_")||!providerId(p.transactionId,"tran_")||
    !(clockTime(p.paidAt)>=clockTime(s.facts.checkedAt)&&clockTime(p.paidAt)<=clockTime(s.expiresAt)))return null;
  return {digest:s.digest,facts:s.facts};
}

/** Further gated while real-input Test settlement is undergoing acceptance. */
export function currentPreviewEvidenceQuote(row,cfg,env,now=new Date()){
  const s=row?.verified?.arrivalEvidence;
  return env.ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT==="yes"&&preview(env)&&owned(row,cfg)&&row.state==="quoted"&&
    validSeal(s)&&s.orderId===row.id&&s.ownerId===row.owner_id&&s.version===row.version&&s.tripDigest===hash(row.trip)&&
    clockTime(s.expiresAt)===clockTime(row.quote_expires)&&clockTime(s.facts.checkedAt)<=+now&&+now<clockTime(s.expiresAt)&&
    s.facts.terminal===row.verified.terminal&&s.facts.localTime===row.verified.localTime;
}
