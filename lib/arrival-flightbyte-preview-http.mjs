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
    localTime:result.flight.localTime,checkedAt:result.flight.source.checkedAt});
}
