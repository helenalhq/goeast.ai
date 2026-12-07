// Pure evidence boundary for the next release candidate. This does not create
// quotes, call a provider, send email or authorize checkout.
import airports from "./arrival-airports.json" with {type:"json"};

import {arrivalExit,clockMinute,localDayMs,routeCoversExitDate,routeCoversExitTime,DAY_MS,CHINA_OFFSET_MS} from "./arrival-exit-window.mjs";
const maxFlightAge=15*60_000;
const fmtFlight=/^[A-Z0-9]{2}[1-9][0-9]{0,3}[A-Z]?$/;
const normalized=s=>typeof s==="string"?s.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase():"";
const tidy=(s,n)=>typeof s==="string"&&s.trim()!==""&&s.length<=n&&!/\p{C}/u.test(s);
const stamp=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(s)?Date.parse(s):NaN;
const hold=reason=>Object.freeze({state:"hold",reason,checkoutAllowed:false});
const safeUrl=s=>{
  if(!tidy(s,500))return false;
  try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash;}catch{return false;}
};

// Public discovery is deliberately conservative, with no flight lookup. A
// route must overlap a possible exit minute of a supported landing date.
export function hasPotentialArrivalRoute(registry,now=new Date()){
  const n=+now;
  if(!Number.isFinite(n)||!Array.isArray(registry?.entries))return false;
  const today=Math.floor((n+CHINA_OFFSET_MS)/DAY_MS)*DAY_MS;
  return registry.entries.some(e=>{
    if(!e||!Object.hasOwn(airports,e.airport)||!airports[e.airport].terminals.includes(e.terminal)||
       !Array.isArray(e.aliases)||!e.aliases.some(a=>tidy(a,120))||
       !tidy(e.branch,100)||!tidy(e.routeId,100)||!tidy(e.cnAddress,150)||!/[\u3400-\u9fff]/.test(e.cnAddress)||
       !safeUrl(e.evidenceUrl)||!safeUrl(e.hotelUrl))return false;
    const reviewed=stamp(e.reviewedAt),expiry=stamp(e.expiresAt);
    if(!(reviewed<=n&&expiry>n&&reviewed<expiry))return false;
    const start=clockMinute(e.exitFrom);
    const end=e.exitBefore==="24:00"?1440:clockMinute(e.exitBefore);
    return [1,2].some(ahead=>[[ahead,90,1440],[ahead+1,0,90]].some(([offset,min,max])=>{
      const dayMs=today+offset*DAY_MS,minute=Math.max(min,start);
      return minute<Math.min(max,end)&&routeCoversExitDate(e,{dayMs})&&expiry>dayMs-CHINA_OFFSET_MS+minute*60_000;
    }));
  });
}

export function evaluateArrivalEligibility({trip,flight,registry,capacity,now}={}){
  const n=now instanceof Date?+now:NaN;
  if(!Number.isFinite(n)||!trip||!Object.hasOwn(airports,trip.airport)||!tidy(trip.hotel,120)||
     typeof trip.flight!=="string"||!fmtFlight.test(trip.flight)||!Number.isFinite(localDayMs(trip.date)))return hold("invalid_trip");
  const landingDay=localDayMs(trip.date), ahead=(landingDay-Math.floor((n+CHINA_OFFSET_MS)/DAY_MS)*DAY_MS)/DAY_MS;
  if(ahead!==1&&ahead!==2)return hold("outside_window");
  if(!tidy(registry?.version,100)||!Array.isArray(registry?.entries))return hold("ground_unavailable");
  const alias=normalized(trip.hotel);
  const properties=registry.entries.filter(e=>e?.airport===trip.airport&&Array.isArray(e.aliases)&&e.aliases.some(a=>normalized(a)===alias));
  if(!properties.length)return hold("hotel_unverified");
  if(new Set(properties.map(e=>e.branch)).size!==1)return hold("hotel_ambiguous");
  if(capacity!=="available")return hold("capacity");
  if(!flight){
    // The 90-minute buffer can move exit to the next China-local day.
    // Reject impossible route/date matches before spending a provider lookup;
    // the actual terminal, day and time still require the dated flight.
    if(!properties.some(e=>{
      const expiry=stamp(e.expiresAt), reviewed=stamp(e.reviewedAt);
      return reviewed<=n&&reviewed<expiry&&expiry>n&&[landingDay,landingDay+DAY_MS].some(dayMs=>
        routeCoversExitDate(e,{dayMs})&&expiry>dayMs-CHINA_OFFSET_MS);
    }))return hold("ground_stale");
    return hold("flight_unavailable");
  }
  if(flight.airport!==trip.airport||flight.date!==trip.date||flight.flight!==trip.flight||
    typeof flight.operatingFlight!=="string"||!fmtFlight.test(flight.operatingFlight)||
    typeof flight.origin!=="string"||!/^[A-Z]{3}$/.test(flight.origin))return hold("flight_mismatch");
  if(flight.status==="cancelled"||flight.status==="diverted")return hold("flight_"+flight.status);
  if(flight.kind!=="date_specific"||!["scheduled","estimated"].includes(flight.status)||
     !airports[trip.airport].terminals.includes(flight.terminal)||!Number.isFinite(clockMinute(flight.localTime))||
     !tidy(flight.source?.name,80)||!safeUrl(flight.source?.url))return hold("flight_unavailable");
  const observed=stamp(flight.source.checkedAt);
  if(!(observed<=n&&observed+maxFlightAge>n))return hold("flight_stale");

  const exit=arrivalExit(trip.date,flight.localTime);
  if(!exit)return hold("flight_unavailable");
  const routes=properties.filter(e=>e.terminal===flight.terminal&&routeCoversExitTime(e,exit));
  if(!routes.length)return hold("route_unverified");
  if(routes.length!==1)return hold("route_ambiguous");
  const entry=routes[0], expiry=stamp(entry.expiresAt), reviewed=stamp(entry.reviewedAt);
  if(!tidy(entry.branch,100)||!tidy(entry.cnAddress,150)||!/[\u3400-\u9fff]/.test(entry.cnAddress)||!tidy(entry.routeId,100)||!safeUrl(entry.evidenceUrl)||!safeUrl(entry.hotelUrl)||
     !(reviewed<=n&&expiry>n&&expiry>exit.utcMs&&reviewed<expiry&&
       routeCoversExitDate(entry,exit)))return hold("ground_stale");
  const expiresAt=new Date(Math.min(n+10*60_000,observed+maxFlightAge,expiry)).toISOString();
  return Object.freeze({state:"eligible",checkoutAllowed:false,snapshot:Object.freeze({
    registryVersion:registry.version,airport:trip.airport,terminal:flight.terminal,branch:entry.branch,cnAddress:entry.cnAddress,routeId:entry.routeId,
    flight:trip.flight,operatingFlight:flight.operatingFlight,origin:flight.origin,date:trip.date,localTime:flight.localTime,
    expectedExitLocal:exit.localStamp,flightStatus:flight.status,
    flightCheckedAt:flight.source.checkedAt,flightSource:flight.source.url,hotelSource:entry.hotelUrl,transportSource:entry.evidenceUrl,expiresAt,
  })});
}
