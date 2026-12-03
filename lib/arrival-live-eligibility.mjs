// Pure evidence boundary for the next release candidate. This does not create
// quotes, call a provider, send email or authorize checkout.
import airports from "./arrival-airports.json" with {type:"json"};

const dayMs=86_400_000, china=8*3_600_000, maxFlightAge=15*60_000;
const fmtFlight=/^[A-Z0-9]{2}[1-9][0-9]{0,3}[A-Z]?$/;
const normalized=s=>typeof s==="string"?s.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase():"";
const tidy=(s,n)=>typeof s==="string"&&s.trim()!==""&&s.length<=n&&!/\p{C}/u.test(s);
const stamp=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(s)?Date.parse(s):NaN;
const clockMin=s=>typeof s==="string"&&/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(s)?60*Number(s.slice(0,2))+Number(s.slice(3)):NaN;
const day=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?Date.parse(s):NaN;
const hold=reason=>Object.freeze({state:"hold",reason,checkoutAllowed:false});
const safeUrl=s=>{
  if(!tidy(s,500))return false;
  try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash;}catch{return false;}
};

export function evaluateArrivalEligibility({trip,flight,registry,capacity,now}={}){
  const n=now instanceof Date?+now:NaN;
  if(!Number.isFinite(n)||!trip||!Object.hasOwn(airports,trip.airport)||!tidy(trip.hotel,120)||
     typeof trip.flight!=="string"||!fmtFlight.test(trip.flight)||!Number.isFinite(day(trip.date)))return hold("invalid_trip");
  const landingDay=day(trip.date), ahead=(landingDay-Math.floor((n+china)/dayMs)*dayMs)/dayMs;
  if(ahead!==1&&ahead!==2)return hold("outside_window");
  if(!tidy(registry?.version,100)||!Array.isArray(registry?.entries))return hold("ground_unavailable");
  const alias=normalized(trip.hotel);
  const properties=registry.entries.filter(e=>e?.airport===trip.airport&&Array.isArray(e.aliases)&&e.aliases.some(a=>normalized(a)===alias));
  if(!properties.length)return hold("hotel_unverified");
  if(new Set(properties.map(e=>e.branch)).size!==1)return hold("hotel_ambiguous");
  if(capacity!=="available")return hold("capacity");
  if(!flight)return hold("flight_unavailable");
  if(flight.airport!==trip.airport||flight.date!==trip.date||flight.flight!==trip.flight||
    typeof flight.operatingFlight!=="string"||!fmtFlight.test(flight.operatingFlight)||
    typeof flight.origin!=="string"||!/^[A-Z]{3}$/.test(flight.origin))return hold("flight_mismatch");
  if(flight.status==="cancelled"||flight.status==="diverted")return hold("flight_"+flight.status);
  if(flight.kind!=="date_specific"||!["scheduled","estimated"].includes(flight.status)||
     !airports[trip.airport].terminals.includes(flight.terminal)||!Number.isFinite(clockMin(flight.localTime))||
     !tidy(flight.source?.name,80)||!safeUrl(flight.source?.url))return hold("flight_unavailable");
  const observed=stamp(flight.source.checkedAt);
  if(!(observed<=n&&observed+maxFlightAge>n))return hold("flight_stale");

  const exitsAfter=clockMin(flight.localTime)+90;
  const arrivalExitLocalMs=landingDay+exitsAfter*60_000;
  const expectedExitUtc=arrivalExitLocalMs-china;
  const routes=properties.filter(e=>e.terminal===flight.terminal&&
    exitsAfter>=clockMin(e.exitFrom)&&exitsAfter<clockMin(e.exitBefore));
  if(!routes.length)return hold("route_unverified");
  if(routes.length!==1)return hold("route_ambiguous");
  const entry=routes[0], expiry=stamp(entry.expiresAt), reviewed=stamp(entry.reviewedAt);
  if(!tidy(entry.branch,100)||!tidy(entry.cnAddress,150)||!/[\u3400-\u9fff]/.test(entry.cnAddress)||!tidy(entry.routeId,100)||!safeUrl(entry.evidenceUrl)||!safeUrl(entry.hotelUrl)||
     !(reviewed<=n&&expiry>n&&expiry>expectedExitUtc&&reviewed<expiry&&
       day(entry.validFrom)<=landingDay&&day(entry.validUntil)>=landingDay))return hold("ground_stale");
  const expiresAt=new Date(Math.min(n+10*60_000,observed+maxFlightAge,expiry)).toISOString();
  return Object.freeze({state:"eligible",checkoutAllowed:false,snapshot:Object.freeze({
    registryVersion:registry.version,airport:trip.airport,terminal:flight.terminal,branch:entry.branch,cnAddress:entry.cnAddress,routeId:entry.routeId,
    flight:trip.flight,operatingFlight:flight.operatingFlight,origin:flight.origin,date:trip.date,localTime:flight.localTime,
    expectedExitLocal:new Date(arrivalExitLocalMs).toISOString().slice(0,16),flightStatus:flight.status,
    flightCheckedAt:flight.source.checkedAt,flightSource:flight.source.url,hotelSource:entry.hotelUrl,transportSource:entry.evidenceUrl,expiresAt,
  })});
}
