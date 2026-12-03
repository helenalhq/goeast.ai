import {isId} from "./arrival-order-binding.mjs";
import {arrivalPreviewDraftEnabled} from "./arrival-quote-preview-http.mjs";
import {ARRIVAL_AUTO_PREVIEW_ORIGIN} from "./arrival-auto-preview-http.mjs";
import {arrivalPreviewGroundRegistry} from "./arrival-live-eligibility-preview.mjs";
import {buildVerifiedArrivalReport} from "./arrival-verified-report.mjs";

/** Only loads persisted receipts; not a quote, checkout or fresh flight lookup. */
export async function readPreviewQuoteReceipt(params,{scope,read,now=()=>new Date()}){
  const missing={status:404};
  if(!arrivalPreviewDraftEnabled(scope.env)||scope.origin!==ARRIVAL_AUTO_PREVIEW_ORIGIN||
    !isId(scope.buyer)||scope.buyer!==scope.testBuyer)return missing;
  const id=params.get("quote"), file=params.get("file");
  if(!(params.toString()==="view=test-quote-receipt"||
    (params.size===3&&params.get("view")==="test-quote-receipt"&&isId(id)&&(file==="pdf"||file==="png"))))return missing;
  const saved=await read(scope.buyer,id);
  if(!saved||!isId(saved.quote_id)||(id&&saved.quote_id!==id))return missing;
  const at=+new Date(saved.claimed_at),expiry=+new Date(saved.expires_at),t=+now(),f=saved.evidence;
  if(!(t-86_400_000<at&&at<=t&&Date.parse(f?.flightCheckedAt)<=at&&at<expiry&&expiry<=Date.parse(f?.expiresAt)))return missing;
  try{if(!buildVerifiedArrivalReport(f,arrivalPreviewGroundRegistry))return missing;}catch{return missing;}
  if(!file)return {status:200,receipt:{quoteId:saved.quote_id,flight:f.flight,date:f.date,airport:f.airport,terminal:f.terminal}};
  const {renderNoPayQuotedReport:make}=await import("./arrival-vercel-renderer.mjs");
  const artifacts=await make({quoteId:saved.quote_id,checkoutAllowed:false,expiresAt:new Date(expiry).toISOString(),evidence:f},
    {registry:arrivalPreviewGroundRegistry,confirmedAt:new Date(at)});
  return {status:200,artifact:{bytes:artifacts[file].data,file}};
}
