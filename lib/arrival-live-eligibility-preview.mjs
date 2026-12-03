import {allowAutomaticPreview,ARRIVAL_AUTO_PREVIEW_ORIGIN as origin} from "./arrival-auto-preview-http.mjs";
import {selectFlightEvidence} from "./arrival-provider-policy.mjs";
import {evaluateArrivalEligibility} from "./arrival-live-eligibility.mjs";

// Reviewed, dated Preview exercise only. This endpoint has no orders or
// quote access. The transport registry does not assign a terminal to flights.
import {previewArrivalProfiles} from "./arrival-preview-ground-profiles.mjs";
const date="2026-12-05";
const sample=(airport,flight,hotel)=>Object.freeze({airport,date,flight,hotel});
const cases=Object.freeze({
  "pvg-new":sample("PVG","NH919","Courtyard by Marriott Shanghai International Tourism and Resorts Zone"),
  "pvg-unknown":sample("PVG","NH919","Courtyard Shanghai"),
  "pek-new":sample("PEK","JL21","Hilton Beijing Capital Airport"),
  "can-new":sample("CAN","SQ850","Crowne Plaza Guangzhou Huadu"),
  "ckg-new":sample("CKG","SQ818","ibis Chongqing Jiangbei Airport Shuanglong Avenue Hotel"),
  "tfu-new":sample("TFU","TG618","Holiday Inn Express Chengdu Tianfu Airport Zone"),
});
const profile=(id,patch={})=>{
  const h=previewArrivalProfiles[id], r=h.route;
  return Object.freeze({airport:h.airport,terminal:r.terminal,branch:h.id,aliases:h.aliases,
    report:Object.freeze({...h.report,cnName:h.cnName,hotelPhone:h.hotelPhone,steps:r.steps}),
    cnAddress:h.cnAddress,hotelUrl:h.hotelSource.url,evidenceUrl:r.source.url,routeId:r.pickupId,
    exitFrom:r.exitWindow?.from??"00:00",exitBefore:r.exitWindow?.before??"23:59",
    reviewedAt:"2026-12-03T06:52:00Z",validFrom:"2026-12-04",validUntil:date,
    expiresAt:"2026-12-06T00:00:00Z",...patch});
};
export const arrivalPreviewGroundRegistry=Object.freeze({version:"five-ground-reviews-2026-12-03",entries:Object.freeze([
  profile("marriott-shatr",{routeId:"pvg-t2-signed-official-taxi",reviewedAt:"2026-12-03T06:47:00Z",
    evidenceUrl:"https://www.shairport.com/pudong/czc/",
    hotelUrl:"https://www.marriott.com/en-us/hotels/shatr-courtyard-shanghai-international-tourism-and-resorts-zone/overview/",
    report:Object.freeze({...previewArrivalProfiles["marriott-shatr"].report,cnName:previewArrivalProfiles["marriott-shatr"].cnName,
      hotelPhone:previewArrivalProfiles["marriott-shatr"].hotelPhone,steps:Object.freeze([
        "After customs in Terminal 2, follow official Taxi signs at arrivals.",
        "Use the signed official taxi queue. Ask the airport information desk if the pickup entrance has changed.",
        "Show the exact Chinese hotel address. Confirm late check-in directly with the hotel."])})}),
  profile("hilton-bjscahi"),profile("ihg-guhgh"),
  // Same Huadu property, independently sourced for T2 (never reuse T3 Door 75).
  // Vendor signs and desk confirmation take priority if individual doors change.
  profile("ihg-guhgh",{terminal:"T2",routeId:"can-t2-signed-gtc-taxi",
    reviewedAt:"2026-12-03T06:57:00Z",exitFrom:"12:30",exitBefore:"21:30",
    evidenceUrl:"https://huacheng.gz-cmc.com/pages/2026/02/02/ca4c3cba136a40a9bc68f72a1386db79.html",
    report:Object.freeze({...previewArrivalProfiles["ihg-guhgh"].report,cnName:previewArrivalProfiles["ihg-guhgh"].cnName,
      hotelPhone:previewArrivalProfiles["ihg-guhgh"].hotelPhone,steps:Object.freeze([
        "After customs at Terminal 2, follow the signs to the official taxi queue in the ground transport center.",
        "Ask the dispatcher for the short-trip taxi queue for Huadu, then show the exact Chinese address below.",
        "If you prefer the hotel shuttle, ask the hotel to confirm a departure from T2 Departures Door 43 before going there."])})}),
  profile("accor-b7l0"),profile("ihg-ctuta"),
])});
const headers={"cache-control":"private, no-store","x-content-type-options":"nosniff",
  "x-robots-tag":"noindex, nofollow","referrer-policy":"same-origin",
  "content-security-policy":"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
const json=(body,status=200)=>Response.json(body,{headers,status});

/** @param {Request} req @param {{env:Record<string,string|undefined>,buyer:()=>Promise<string|null>,allowedBuyer:string,now?:()=>Date,lookup?:(q:any)=>Promise<any>}} options */
export async function arrivalEligibilityPreview(req,{env,buyer,allowedBuyer,now=()=>new Date(),lookup=undefined}){
  const u=new URL(req.url);
  if(!allowAutomaticPreview(env)||env.ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE!=="yes"||
    env.ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT!=="no"||u.origin!==origin||
    (req.method!=="GET"&&(req.method!=="POST"||req.headers.get("origin")!==origin))||
    !allowedBuyer||await buyer()!==allowedBuyer)return json({error:"Not found"},404);
  if(req.method==="GET"){
    if(u.search!=="?eligibilityQA=1")return json({error:"Not found"},404);
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><title>GoEast itinerary validation</title>
      <h1>GoEast itinerary validation</h1><p>Preview only. No orders, checkout or emails. The new flight check uses at most two free requests.</p>
      <form method="post" action="?eligibilityCase=pvg-new"><button type="submit">Check December 5 ANA 919 and exact Marriott</button></form>
      <form method="post" action="?eligibilityCase=pvg-unknown"><button type="submit">Check an ambiguous hotel (no flight lookup)</button></form>
      <form method="post" action="?eligibilityCase=pek-new"><button type="submit">Check December 5 Beijing JL21</button></form>
      <form method="post" action="?eligibilityCase=can-new"><button type="submit">Check December 5 Guangzhou SQ850</button></form>
      <form method="post" action="?eligibilityCase=ckg-new"><button type="submit">Check December 5 Chongqing SQ818</button></form>
      <form method="post" action="?eligibilityCase=tfu-new"><button type="submit">Check December 5 Chengdu TG618</button></form>`,
      {headers:{...headers,"content-type":"text/html; charset=utf-8"}});
  }
  const example=u.searchParams.get("eligibilityCase")??"";
  if(u.searchParams.size!==1||!Object.hasOwn(cases,example))return json({error:"Invalid example"},400);
  return json(await checkArrivalPreviewTrip(cases[example],{now,lookup}));
}

export function allowArrivalPreflight(env){
  return allowAutomaticPreview(env)&&env.ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE==="yes"&&
    env.ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT==="no";
}

/** Only the four itinerary fields are accepted. No order, email, or checkout side effects.
 * @param {any} input
 * @param {{now?:()=>Date,lookup?:(q:{flight:string,airport:string,arrivalDate:string})=>Promise<any>}} options
 */
export async function checkArrivalPreviewTrip(input,options={}){
  return (await loadArrivalPreviewEvidence(input,options)).decision;
}
export const arrivalPreviewRegistryVersion=arrivalPreviewGroundRegistry.version;

/** @param {any} input
 * @param {{now?:()=>Date,lookup?:(q:{flight:string,airport:string,arrivalDate:string})=>Promise<any>}} options
 */
export async function loadArrivalPreviewEvidence(input,{now=()=>new Date(),lookup=undefined}={}){
  const trip=input&&Object.keys(input).length===4&&["airport","date","flight","hotel"].every(k=>typeof input[k]==="string")
    ?{airport:input.airport.trim().toUpperCase(),date:input.date.trim(),flight:input.flight.trim().toUpperCase(),hotel:input.hotel.trim()}:null;
  const checks={trip,registry:arrivalPreviewGroundRegistry,capacity:"available"};
  const initial=evaluateArrivalEligibility({...checks,now:now()});
  if(initial.reason!=="flight_unavailable")return {decision:initial,evidence:null};
  const found=await selectFlightEvidence({flight:trip.flight,airport:trip.airport,arrivalDate:trip.date},{clock:now,primary:lookup});
  if(found.kind!=="verified")return {decision:{state:"hold",reason:found.reason,checkoutAllowed:false},evidence:null};
  const evidence={...checks,flight:found.flight};
  return {decision:evaluateArrivalEligibility({...evidence,now:now()}),evidence};
}
