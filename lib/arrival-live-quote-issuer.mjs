import {isId,normalizeTrip,PRICE_CENTS} from "./arrival-order-binding.mjs";
import {evaluateArrivalEligibility} from "./arrival-live-eligibility.mjs";
import {buildVerifiedArrivalReport} from "./arrival-verified-report.mjs";
import {buildLiveDeliveryBinding} from "./arrival-live-automatic-worker.mjs";

const minute=60_000;
const maxCheckoutWindow=8*minute;
const minCheckoutWindow=3*minute;
const deliveryReserve=2*minute;
const hold=reason=>({state:"hold",reason,checkoutAllowed:false});
/** Internal issuer. Source, registry, owner and store come from the server, not the request.
 * @param {unknown} input
 * @param {{owner:string,attempt:string,registry:any,lookup:(trip:{airport:string,date:string,flight:string})=>Promise<any>,reserve:()=>Promise<boolean>,save:(q:any)=>Promise<any>,now?:()=>Date}} deps
 */
export async function issueLiveArrivalQuote(input,{owner,attempt,registry,lookup,reserve,save,now=()=>new Date()}){
  const first=now();
  if(!isId(owner)||!isId(attempt)||!Number.isFinite(+first))return hold("invalid_trip");
  const trip=normalizeTrip(input,new Date(+first+8*3_600_000).toISOString().slice(0,10));
  if(!trip)return hold("invalid_trip");
  const scope={trip,registry,capacity:"available"};
  // Route/property/date rejection must occur before requesting a flight or using quota.
  const pre=evaluateArrivalEligibility({...scope,now:first});
  if(pre.reason!=="flight_unavailable")return hold(pre.reason??"invalid_trip");
  let flight;
  try {
    if(await reserve()!==true)return hold("capacity");
    flight=await lookup({airport:trip.airport,date:trip.date,flight:trip.flight});
  } catch{return hold("flight_unavailable");}
  const issuedAt=now(),decision=evaluateArrivalEligibility({...scope,flight,now:issuedAt});
  if(decision.state!=="eligible")return hold(decision.reason??"flight_unavailable");
  const evidence=decision.snapshot;
  let report,automaticDelivery;
  try {
    report=buildVerifiedArrivalReport(evidence,registry);
    if(!report)return hold("route_unverified");
    automaticDelivery=buildLiveDeliveryBinding(evidence,registry);
  }catch{return hold("route_unverified");}
  // Give buyers time at the hosted checkout without extending the verified evidence.
  const quoteEnd=Math.min(+issuedAt+maxCheckoutWindow,Date.parse(evidence.expiresAt)-deliveryReserve);
  if(!(quoteEnd>=+issuedAt+minCheckoutWindow))return hold("flight_stale");
  const dueAt=new Date(evidence.expiresAt).toISOString(), quoteExpires=new Date(quoteEnd).toISOString();
  const saved=await save({owner,attempt,trip,verified:{hotel:report.hotelName,terminal:evidence.terminal,
    localTime:evidence.localTime,automaticDelivery},quoteExpires,dueAt});
  if(!saved||!isId(saved.id)||saved.state!=="quoted")return hold("quote_unavailable");
  // Persisting evidence is not authorization to create a payment session.
  return {state:"quoted",id:saved.id,checkoutAllowed:false,price:{amount:PRICE_CENTS,currency:"USD"}};
}
