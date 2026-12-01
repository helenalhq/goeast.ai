// Server-side candidate. No key is read from a public environment variable.
import airports from "./arrival-airports.json" with {type:"json"};

const day=86_400_000;
const base="https://api.flightbyte.dev/v1/flights/";
const hold=reason=>({kind:"hold",reason});
const iso=value=>typeof value==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(value)?Date.parse(value):NaN;
const china=ms=>new Date(ms+8*3600_000).toISOString();
const terminalId=value=>typeof value==="string"?(/^\d$/.test(value)?`T${value}`:value):"";

// Physical topology is not an airline terminal assignment. Only a blank
// field at this single-terminal airport can use this separately sourced fact.
const pkxTopology=Object.freeze({kind:"airport_topology",name:"CAAC",
  url:"https://www.caac.gov.cn/English/News/202305/t20230515_219345.html",
  reviewThrough:"2026-12-31"});

function normalize(raw,q,departureDate,now){
  const {flight,airport,arrivalDate}=q;
  const origin=raw?.departure?.airport?.iata;
  if(!/^[A-Z]{3}$/.test(origin??"")||raw?.arrival?.airport?.iata!==airport||
     raw?.flightKey!==`${flight}:${departureDate}@${origin}-${airport}`)return hold("source_unverified");
  const status=raw.status??{};
  const gate=raw.arrival.times??{};
  const scheduled=iso(gate.scheduledGate?.utc);
  if(!Number.isFinite(scheduled))return hold("source_unverified");
  if(china(scheduled).slice(0,10)!==arrivalDate)return hold("not_found");
  if(status.cancelled===true||status.phase==="cancelled")return hold("cancelled");
  if(status.diverted===true||["diverted","redirected"].includes(status.phase))return hold("diverted");
  const checkedAt=raw.fetchedAt;
  const age=+now-iso(checkedAt);
  if(!(age>=0&&age<=900_000)||!["scheduled","boarding","departed","en_route"].includes(status.phase)||
     status.cancelled!==false||status.diverted!==false||!Array.isArray(raw.alternates)||
     raw.alternates.length>1||raw.alternates.some(a=>a?.selected!==true)||
     raw.carrier?.iata!==flight.slice(0,2)||raw.operatedBy!=null)return hold("source_unverified");
  const rawTerminal=raw.arrival.terminal;
  const topology=airport==="PKX"&&arrivalDate<=pkxTopology.reviewThrough&&
    (rawTerminal==null||(typeof rawTerminal==="string"&&rawTerminal.trim()===""))?pkxTopology:null;
  const terminal=topology?"Main terminal":terminalId(rawTerminal);
  if(!airports[airport].terminals.includes(terminal))return hold("terminal_missing");
  const estimated=gate.estimatedGate!=null;
  if(gate.actualGate!=null||(status.delayed===true&&!estimated))return hold("source_unverified");
  const effective=estimated?iso(gate.estimatedGate?.utc):scheduled;
  if(!Number.isFinite(effective)||china(effective).slice(0,10)!==arrivalDate)return hold("source_unverified");
  return {kind:"verified",flight:{kind:"date_specific",flight,operatingFlight:flight,origin,airport,date:arrivalDate,
    localTime:china(effective).slice(11,16),terminal,status:estimated?"estimated":"scheduled",
    ...(topology?{terminalEvidence:topology}:{}),
    source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt,validThrough:arrivalDate}}};
}

/**
 * Each HTTP attempt requires an allocated lookup, from a server-side atomic quota.
 * Returns operational data only; this does not grant checkout or deliver an artifact.
 * @param {{key?:string,fetcher?:typeof fetch,reserve?:()=>Promise<boolean>,clock?:()=>Date}} config
 */
export function createFlightByteLookup({key,fetcher=fetch,reserve,clock=()=>new Date()}={}){
  return async q=>{
    const m=/^([A-Z0-9]{2})([1-9]\d{0,3}[A-Z]?)$/.exec(q?.flight??"");
    const {airport,arrivalDate}=q??{};
    const value=Date.parse(arrivalDate);
    if(!m||!Object.hasOwn(airports,airport)||!/^\d{4}-\d\d-\d\d$/.test(arrivalDate??"")||
       !Number.isFinite(value)||new Date(value).toISOString().slice(0,10)!==arrivalDate)return hold("invalid_trip");
    if(typeof key!=="string"||!key||typeof reserve!=="function")return hold("source_unavailable");
    let positive=null;
    for(const date of [arrivalDate,new Date(value-day).toISOString().slice(0,10)]){
      let observation;
      try{
        if(await reserve()!==true)return hold("source_unavailable");
        const url=new URL(`${m[1]}/${m[2]}/${date}`,base);
        url.searchParams.set("destination",airport);
        url.searchParams.set("refresh","true");
        const result=await fetcher(url,{headers:{"x-api-key":key,accept:"application/json"},redirect:"error",
          cache:"no-store",signal:AbortSignal.timeout(5_000)});
        if(result.status===404)continue;
        if(!result.ok)return hold(result.status===409?"conflict":"source_unavailable");
        observation=normalize(await result.json(),q,date,clock());
      }catch{return hold("source_unavailable");}
      if(observation.kind==="hold"){
        if(observation.reason==="not_found")continue;
        return observation;
      }
      if(positive)return hold("conflict");
      positive=observation;
    }
    return positive??hold("not_found");
  };
}
