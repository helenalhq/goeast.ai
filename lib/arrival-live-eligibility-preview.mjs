import {allowAutomaticPreview,ARRIVAL_AUTO_PREVIEW_ORIGIN as origin} from "./arrival-auto-preview-http.mjs";
import {selectFlightEvidence} from "./arrival-provider-policy.mjs";
import {evaluateArrivalEligibility} from "./arrival-live-eligibility.mjs";

// Reviewed, dated Preview exercise only. This endpoint has no orders or
// quote access. The transport registry does not assign a terminal to flights.
const hotel="Courtyard by Marriott Shanghai International Tourism and Resorts Zone";
const cases=Object.freeze({
  "pvg-new":Object.freeze({airport:"PVG",date:"2026-12-05",flight:"NH919",hotel}),
  "pvg-unknown":Object.freeze({airport:"PVG",date:"2026-12-05",flight:"NH919",hotel:"Courtyard Shanghai"}),
});
const registry=Object.freeze({version:"pvg-ground-review-2026-12-03",entries:Object.freeze([Object.freeze({
  airport:"PVG",terminal:"T2",branch:"marriott-shatr",aliases:Object.freeze([hotel,"上海国际旅游度假区万怡酒店"]),
  routeId:"pvg-t2-signed-official-taxi",exitFrom:"00:00",exitBefore:"23:59",
  evidenceUrl:"https://www.shairport.com/pudong/czc/",
  hotelUrl:"https://www.marriott.com/en-us/hotels/shatr-courtyard-shanghai-international-tourism-and-resorts-zone/overview/",
  reviewedAt:"2026-12-03T06:47:00Z",validFrom:"2026-12-04",validUntil:"2026-12-05",expiresAt:"2026-12-06T00:00:00Z",
})])});
const headers={"cache-control":"private, no-store","x-content-type-options":"nosniff",
  "x-robots-tag":"noindex, nofollow","referrer-policy":"same-origin",
  "content-security-policy":"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"};
const json=(body,status=200)=>Response.json(body,{headers,status});
const hold=reason=>json({state:"hold",reason,checkoutAllowed:false});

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
      <form method="post" action="?eligibilityCase=pvg-unknown"><button type="submit">Check an ambiguous hotel (no flight lookup)</button></form>`,
      {headers:{...headers,"content-type":"text/html; charset=utf-8"}});
  }
  const example=u.searchParams.get("eligibilityCase")??"";
  if(u.searchParams.size!==1||!Object.hasOwn(cases,example))return json({error:"Invalid example"},400);
  const trip=cases[example];
  const checks={trip,registry,capacity:"available"};
  const initial=evaluateArrivalEligibility({...checks,now:now()});
  if(initial.reason!=="flight_unavailable")return json(initial);
  const found=await selectFlightEvidence({flight:trip.flight,airport:trip.airport,arrivalDate:trip.date},{clock:now,primary:lookup});
  if(found.kind!=="verified")return hold(found.reason);
  return json(evaluateArrivalEligibility({...checks,now:now(),flight:found.flight}));
}
