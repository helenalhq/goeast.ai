import {allowAutomaticPreview,ARRIVAL_AUTO_PREVIEW_ORIGIN as origin} from "./arrival-auto-preview-http.mjs";
import {selectFlightEvidence} from "./arrival-provider-policy.mjs";
const samples={pvg:{flight:"NH967",airport:"PVG"},pkx:{flight:"SQ810",airport:"PKX"}};
const json=(body,status=200)=>Response.json(body,{status,headers:{"cache-control":"private, no-store",
  "x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow","referrer-policy":"no-referrer"}});
/** @param {Request} req
 * @param {{env:Record<string,string|undefined>,buyer:()=>Promise<string|null>,allowedBuyer:string,now?:()=>Date,lookup:(q: any)=>Promise<any>}} options
 */
export async function flightBytePreviewProbe(req,{env,buyer,allowedBuyer,now=()=>new Date(),lookup}){
  const u=new URL(req.url);
  if(!allowAutomaticPreview(env)||env.ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE!=="yes"||u.origin!==origin||
      req.method!=="POST"||req.headers.get("origin")!==origin)return json({error:"Not found"},404);
  const owner=await buyer();
  if(!allowedBuyer||owner!==allowedBuyer)return json({error:"Not found"},404);
  const sample=u.searchParams.get("sample")??"", date=u.searchParams.get("date")??"";
  if(!Object.hasOwn(samples,sample)||u.searchParams.size!==2||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date))
    return json({error:"Invalid sample"},400);
  const {flight,airport}=samples[sample];
  const result=await selectFlightEvidence({flight,airport,arrivalDate:date},{clock:now,primary:lookup});
  if(result.kind!=="verified"){
    if(result.reason==="invalid_trip"||result.reason==="outside_primary_window")return json({error:"Date outside probe window"},400);
    return json({flight,airport,date,state:"hold",reason:result.reason});
  }
  return json({flight,airport,date,state:"flight_verified",terminal:result.flight.terminal,
    localTime:result.flight.localTime,checkedAt:result.flight.source.checkedAt,
    ...(result.flight.terminalEvidence?{terminalEvidence:result.flight.terminalEvidence}:{})});
}

/** @param {Request} req
 * @param {{env:Record<string,string|undefined>,buyer:()=>Promise<string|null>,allowedBuyer:string,now?:()=>Date}} options
 */
export async function flightBytePreviewConsole(req,{env,buyer,allowedBuyer,now=()=>new Date()}){
  const u=new URL(req.url);
  if(!allowAutomaticPreview(env)||env.ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE!=="yes"||u.origin!==origin||
      req.method!=="GET"||u.search!=="?flightbyteQA=1"||!allowedBuyer||await buyer()!==allowedBuyer)
    return json({error:"Not found"},404);
  // China Standard Time is UTC+8 without daylight saving. Use tomorrow's local arrival date.
  const date=new Date(+now()+32*60*60*1000).toISOString().slice(0,10);
  const forms=Object.entries(samples).map(([sample,{flight,airport}])=>
    `<form method="post" action="?sample=${sample}&amp;date=${date}"><button type="submit">Check ${flight} to ${airport}</button></form>`).join("");
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="referrer" content="same-origin"><title>FlightByte Preview QA</title>
    <h1>FlightByte Preview QA</h1><p>Arrival date in China: ${date}</p>
    <p>Each check can use up to two free live requests. No orders or payments are created.</p>${forms}</html>`,
    {headers:{"content-type":"text/html; charset=utf-8","cache-control":"private, no-store",
      "x-content-type-options":"nosniff","x-robots-tag":"noindex, nofollow","referrer-policy":"same-origin",
      "content-security-policy":"default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
