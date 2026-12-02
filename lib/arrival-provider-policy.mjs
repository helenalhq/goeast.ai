// Offline selection policy, not a licensed adapter or a checkout permission.
import airports from "./arrival-airports.json" with {type:"json"};

const dayMs=86_400_000;
const flightNumber=/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/;
const hold=reason=>({kind:"hold",reason});
const hardStops=new Set(["cancelled","conflict","diverted"]);
const fallbackStops=new Set([...hardStops,"terminal_missing"]);
const asDate=value=>{
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return NaN;
  const ms=Date.parse(value);
  return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===value?ms:NaN;
};

async function lookup(adapter,q,clock){
  if(typeof adapter!=="function")return hold("source_unavailable");
  let result;
  try{result=await adapter(q);}catch{return hold("source_unavailable");}
  if(result?.kind!=="verified")
    return hold(new Set([...fallbackStops,"not_found","source_unavailable"]).has(result?.reason)?result.reason:"source_unverified");
  const f=result.flight, checked=f?.source?.checkedAt;
  const age=+clock()-Date.parse(checked);
  if(f?.kind!=="date_specific"||f.flight!==q.flight||f.airport!==q.airport||f.date!==q.arrivalDate||
    !flightNumber.test(f.operatingFlight??"")||!/^([A-Z]{3})$/.test(f.origin??"")||
    !airports[q.airport].terminals.includes(f.terminal)||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(f.localTime??"")||
    !["scheduled","estimated"].includes(f.status)||
    typeof checked!=="string"||!checked.endsWith("Z")||!(age>=0&&age<=900_000))return hold("source_unverified");
  return {kind:"verified",flight:f};
}

/**
 * Adapters return normalized date-specific operational evidence or a hold.
 * Pass secondary only in authorized trial contexts with an enforced gift-credit budget.
 * @param {{flight:string,airport:string,arrivalDate:string}} request
 * @param {{now?:Date,clock?:()=>Date,primary?:(q:any)=>Promise<any>,secondary?:(q:any)=>Promise<any>}} options
 */
export async function selectFlightEvidence({flight,airport,arrivalDate}, {now,clock=()=>now??new Date(),primary,secondary}={}){
  const local=+clock()+8*3600_000;
  const ahead=(asDate(arrivalDate)-Math.floor(local/dayMs)*dayMs)/dayMs;
  if(!flightNumber.test(flight??"")||!Object.hasOwn(airports,airport)||!(ahead>=0&&ahead<=60))return hold("invalid_trip");
  const q=Object.freeze({flight,airport,arrivalDate});
  // The trial only established near-term usefulness, not a guaranteed vendor horizon.
  const p=ahead<=2?await lookup(primary,q,clock):hold("outside_primary_window");
  if(p.kind==="verified")return {...p,provider:"flightbyte"};
  if(hardStops.has(p.reason)||typeof secondary!=="function")return p;
  const s=await lookup(secondary,q,clock);
  if(s.kind==="verified")return {kind:"plan_only",flight:s.flight,provider:"variflight",reason:"needs_operational_confirmation"};
  return fallbackStops.has(s.reason)?s:p;
}
