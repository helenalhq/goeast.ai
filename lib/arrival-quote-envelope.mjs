// Server-side only. This Preview draft neither writes an order nor calls a merchant.
import {createHash,createHmac,timingSafeEqual} from "node:crypto";
import {isId,normalizeTrip,PRICE_CENTS} from "./arrival-order-binding.mjs";
import {evaluateArrivalEligibility} from "./arrival-live-eligibility.mjs";

const ttl=5*60_000, china=8*3_600_000;
const format="goeast-arrival-no-pay-draft-v1";
const base64=/^[A-Za-z0-9_-]+$/;
const digest=trip=>createHash("sha256").update(JSON.stringify(trip)).digest("hex");
const normalized=(trip,now)=>normalizeTrip(trip,new Date(+now+china).toISOString().slice(0,10));
const matchContext=(c)=>c?.environment==="preview"&&isId(c.buyerId)&&isId(c.quoteId)&&
  c.offer?.id==="arrival-auto-v1"&&c.offer.amount===PRICE_CENTS&&c.offer.currency==="USD"&&
  Buffer.isBuffer(c.key)&&c.key.length===32&&c.now instanceof Date&&Number.isFinite(+c.now);
const mac=(key,b64)=>createHmac("sha256",key).update(format+".").update(b64).digest();
const facts=(payload)=>Object.freeze({quoteId:payload.quoteId,
  expiresAt:new Date(payload.exp).toISOString(),price:Object.freeze({id:payload.offer,amount:payload.amount,currency:payload.currency}),
  evidence:Object.freeze(payload.evidence),checkoutAllowed:false});

/** @param {any} c */
export function createArrivalQuoteDraft(c){
  if(!matchContext(c))return null;
  const trip=normalized(c.trip,c.now);
  if(!trip)return null;
  // Re-evaluate from the independently loaded evidence; a client-visible snapshot
  // is not accepted here, even if it has the same schema.
  const decision=evaluateArrivalEligibility({trip,now:c.now,flight:c.eligibility?.flight,
    registry:c.eligibility?.registry,capacity:c.eligibility?.capacity});
  if(decision.state!=="eligible")return null;
  const exp=Math.min(+c.now+ttl,Date.parse(decision.snapshot.expiresAt));
  if(!(exp>+c.now))return null;
  const payload={v:format,environment:c.environment,quoteId:c.quoteId,buyerId:c.buyerId,
    offer:c.offer.id,amount:c.offer.amount,currency:c.offer.currency,trip:digest(trip),
    iat:+c.now,exp,evidence:decision.snapshot};
  const b64=Buffer.from(JSON.stringify(payload)).toString("base64url");
  return Object.freeze({preview:facts(payload),token:b64+"."+mac(c.key,b64).toString("base64url")});
}

/** @param {any} c */
export function readArrivalQuoteDraft(c){
  if(!matchContext(c)||typeof c.token!=="string"||c.token.length>6500||
    typeof c.registryVersion!=="string"||!c.registryVersion)return null;
  const trip=normalized(c.trip,c.now);
  if(!trip)return null;
  const parts=c.token.split(".");
  if(parts.length!==2||!parts.every(x=>base64.test(x))||parts[1].length!==43)return null;
  const [body,signature]=parts;
  const supplied=Buffer.from(signature,"base64url");
  if(supplied.length!==32||supplied.toString("base64url")!==signature||
      !timingSafeEqual(mac(c.key,body),supplied))return null;
  let x;
  try{x=JSON.parse(Buffer.from(body,"base64url").toString("utf8"));}catch{return null;}
  if(x?.v!==format||x.environment!==c.environment||x.buyerId!==c.buyerId||x.quoteId!==c.quoteId||x.offer!==c.offer.id||
     x.amount!==c.offer.amount||x.currency!==c.offer.currency||x.trip!==digest(trip)||
     !Number.isSafeInteger(x.exp)||!Number.isSafeInteger(x.iat)||!(x.iat<=+c.now&&+c.now<x.exp&&x.exp<=x.iat+ttl)||
     x.evidence?.registryVersion!==c.registryVersion||Date.parse(x.evidence.expiresAt)<x.exp)return null;
  return facts(x);
}

/**
 * Only a durable claim callback can turn a valid draft into a claimed offer.
 * The runtime must atomically insert unique quote_id and lock the corresponding
 * version/owner in the same transaction; keep expiry in that transaction too.
 * No fallback to a second claim, and this return value still cannot enable payment.
 * @param {any} c
 */
export async function claimArrivalQuoteDraft(c){
  const read=readArrivalQuoteDraft(c);
  if(!read||typeof c.claim!=="function")return null;
  try{
    return (await c.claim(Object.freeze({...read,buyerId:c.buyerId})))===true?read:null;
  }catch{return null;}
}
