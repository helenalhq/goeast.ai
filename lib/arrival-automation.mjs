// Offline decision core. Only server-owned adapters may supply evidence; do not
// wire raw client records to this function or expose a paid API before review.
import airports from "./arrival-airports.json" with {type:"json"};
const pref=new Set(["no_mobile_data","no_mobile_payments","extra_luggage"]);
const dayMs=86_400_000, offset=8*3_600_000;
const date=value=>typeof value==="string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
const minute=value=>typeof value==="string"&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
  ? Number(value.slice(0,2))*60+Number(value.slice(3)) : null;
const norm=value=>typeof value==="string"?value.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase():"";
const plain=(v,max)=>typeof v==="string"&&v.trim().length>0&&v.length<=max&&!/\p{C}/u.test(v);
const stop=reason=>({status:"unsupported",reason});
const unique=rows=>[...new Map(rows.map(r=>[JSON.stringify(r),r])).values()];

function fresh(s,forDay,now){
  if(!s||!plain(s.name,80)||!date(s.validThrough)||s.validThrough<forDay||
      typeof s.checkedAt!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(s.checkedAt))return false;
  const age=now-Date.parse(s.checkedAt);
  if(!(age>=0&&age<=dayMs))return false;
  try{const u=new URL(s.url);return u.protocol==="https:"&&!u.username&&!u.password&&!u.search&&!u.hash;}catch{return false;}
}

export function checkAutomaticArrival(input,evidence,now=new Date()){
  if(!input||!Object.hasOwn(airports,input.airport))return stop("airport_not_supported");
  const today=new Date(+now+offset).toISOString().slice(0,10);
  const {airport}=input,{date:day}=input;
  const flight=norm(input.flight).toUpperCase().replaceAll(" ","");
  if(!date(day)||day<=today||Date.parse(day)-Date.parse(today)>60*dayMs||!/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(flight)||
     !plain(input.hotel,120)||!Array.isArray(input.preferences)||input.preferences.some(p=>!pref.has(p)))return stop("invalid_trip");
  const flights=unique((evidence?.flights??[]).filter(x=>x.airport===airport&&x.flight===flight&&x.date===day&&fresh(x.source,day,now)));
  if(flights.length>1)return stop("flight_ambiguous");
  const f=flights[0];
  if(!f||!airports[airport].terminals.includes(f.terminal)||minute(f.localTime)===null)return stop("flight_unverified");
  // A newly captured seasonal schedule is not an exact-date operational record.
  // Keep contrary rows in the ambiguity check above, including cancellations.
  if(f.kind!=="date_specific"||!["scheduled","estimated"].includes(f.status))return stop("flight_status_unverified");
  const matches=unique((evidence?.hotels??[]).filter(x=>x.airport===airport&&norm(x.name)===norm(input.hotel)&&fresh(x.source,day,now)));
  if(matches.length>1)return stop("hotel_ambiguous");
  const h=matches[0];
  if(!h||!plain(h.name,120)||!plain(h.addressEnglish,230)||!plain(h.cnAddress,120)||!plain(h.cnPrompt,80)||
     !/[\u3400-\u9fff]/.test(h.cnAddress)||!/[\u3400-\u9fff]/.test(h.cnPrompt)||!/^[+() 0-9-]{7,30}$/.test(h.hotelPhone))return stop("hotel_unverified");

  // Allow 90 minutes after scheduled touchdown for deplaning, immigration and bags.
  // This is conservative planning guidance, not a promise of clearance time.
  const exit=Date.parse(day)+((minute(f.localTime)+90)*60_000);
  const routeDay=new Date(exit).toISOString().slice(0,10);
  const routeMinute=(exit-Date.parse(routeDay))/60_000;
  const routes=(evidence?.routes??[]).filter(x=>x.airport===airport&&x.terminal===f.terminal&&x.forDate===routeDay&&
    fresh(x.source,routeDay,now)&&Array.isArray(x.steps)&&x.steps.length>=3&&x.steps.length<=5&&x.steps.every(s=>plain(s,230)));
  // A terminal-specific staffed taxi fallback must be verified. Do not treat a
  // stop or last departure time on its own as a route to the exact hotel.
  const taxis=unique(routes.filter(x=>x.mode==="taxi"&&x.lastBoarding===null));
  if(taxis.length!==1)return stop("route_unverified");
  const rail=unique(routes.filter(x=>x.mode==="rail"&&norm(x.hotel)===norm(h.name)&&minute(x.firstBoarding)!==null&&
    minute(x.lastBoarding)!==null&&minute(x.firstBoarding)<=routeMinute&&minute(x.lastBoarding)>=routeMinute+15));
  return {status:"ready",trip:{airport,date:day,flight,hotel:h.name,terminal:f.terminal,localTime:f.localTime,
    preferences:[...new Set(input.preferences)].sort()},hotel:h,route:rail.length===1?rail[0]:taxis[0],fallback:taxis[0],sources:{flight:f.source,hotel:h.source,transport:(rail.length===1?rail[0]:taxis[0]).source},
    fallbackSource:taxis[0].source,expectedExitLocal:new Date(exit).toISOString().slice(0,16)};
}
