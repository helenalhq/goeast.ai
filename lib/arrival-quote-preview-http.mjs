import {randomUUID} from "node:crypto";
import {isId,normalizeTrip,PRICE_CENTS} from "./arrival-order-binding.mjs";
import {allowArrivalPreflight,arrivalPreviewRegistryVersion,loadArrivalPreviewEvidence} from "./arrival-live-eligibility-preview.mjs";
import {ARRIVAL_AUTO_PREVIEW_ORIGIN} from "./arrival-auto-preview-http.mjs";
import {claimArrivalQuoteDraft,createArrivalQuoteDraft} from "./arrival-quote-envelope.mjs";

const offer={id:"arrival-auto-v1",currency:"USD",amount:PRICE_CENTS};
const hold=reason=>({state:"hold",reason,checkoutAllowed:false});

export function arrivalPreviewDraftEnabled(env){
  if(!allowArrivalPreflight(env))return false;
  const encoded=env.ARRIVAL_PREVIEW_DRAFT_KEY;
  return typeof encoded==="string"&&/^[A-Za-z0-9_-]{43}$/.test(encoded)&&Buffer.from(encoded,"base64url").toString("base64url")===encoded;
}

/** Routes a no-payment API on the same authenticated origin. The caller verifies
 * origin, session and content length before dispatch, and supplies the isolated store.
 * @param {string} action
 * @param {any} input
 * @param {{scope:any, now?:()=>Date,lookup?:(q:any)=>Promise<any>,claim?:(record:any)=>Promise<boolean>}} deps
 */
export async function runPreviewDraftAction(action,input,{scope,now=()=>new Date(),lookup,claim}){
  if(!arrivalPreviewDraftEnabled(scope?.env??{})||scope.origin!==ARRIVAL_AUTO_PREVIEW_ORIGIN||
      !isId(scope.buyer)||scope.buyer!==scope.testBuyer)return {status:404};
  const encoded=scope.env.ARRIVAL_PREVIEW_DRAFT_KEY;
  const key=Buffer.from(encoded,"base64url");
  const context={offer,buyerId:scope.buyer,key,environment:"preview",registryVersion:arrivalPreviewRegistryVersion};

  if(action==="draftQuote"){
    if(!input||Object.keys(input).length!==1||!Object.hasOwn(input,"trip"))return {status:400};
    const normalized=normalizeTrip(input.trip,new Date(+now()+8*3_600_000).toISOString().slice(0,10));
    if(!normalized)return {status:400};
    const {airport,date,flight,hotel}=normalized;
    const sample=await loadArrivalPreviewEvidence({airport,date,flight,hotel},{now,lookup});
    if(sample.decision.state!=="eligible")return {status:200,body:sample.decision};
    const result=createArrivalQuoteDraft({...context,quoteId:randomUUID(),trip:input.trip,now:now(),eligibility:sample.evidence});
    return {status:200,body:result??hold("evidence_expired")};
  }
  if(action==="claimDraftQuote"){
    if(!input||Object.keys(input).length!==3||!isId(input.quoteId)||typeof input.token!=="string"||!Object.hasOwn(input,"trip"))
      return {status:400};
    const quote=await claimArrivalQuoteDraft({...context,quoteId:input.quoteId,trip:input.trip,token:input.token,now:now(),claim});
    return quote?{status:200,body:{state:"draft_confirmed",checkoutAllowed:false,quote}}:{status:409};
  }
  return {status:404};
}
