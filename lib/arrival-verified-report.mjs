// No merchant, authentication or deployment dependency. The caller supplies a
// stored server-owned evidence snapshot and its pinned reviewed registry edition.
import airports from "./arrival-airports.json" with {type:"json"};
const hhmm=t=>typeof t==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const minutes=t=>60*Number(t.slice(0,2))+Number(t.slice(3));
const day=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString().slice(0,10)===s;
const validLink=s=>{try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash;}catch{return false;}};

export function buildVerifiedArrivalReport(evidence,registry){
  if(!evidence||!registry?.version||evidence.registryVersion!==registry.version||!Array.isArray(registry.entries)||
    !Object.hasOwn(airports,evidence.airport)||!airports[evidence.airport].terminals.includes(evidence.terminal)||
    !hhmm(evidence.localTime)||!day(evidence.date)||!/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(evidence.flight??"")||
    !validLink(evidence.flightSource)||!validLink(evidence.hotelSource)||!validLink(evidence.transportSource))return null;
  const routes=registry.entries.filter(e=>e?.airport===evidence.airport&&e.terminal===evidence.terminal&&
    e.branch===evidence.branch&&e.routeId===evidence.routeId);
  if(routes.length!==1)return null;
  const [route]=routes,p=route.report;
  if(!p?.font||!p.hotelName||!p.hotelPhone||!p.cnName||!Array.isArray(p.steps)||
    p.steps.length<3||p.steps.length>5||p.steps.some(s=>typeof s!=="string"||s.length<8||s.length>240)||
    route.cnAddress!==evidence.cnAddress||route.hotelUrl!==evidence.hotelSource||route.evidenceUrl!==evidence.transportSource||
    !day(route.validFrom)||!day(route.validUntil)||evidence.date<route.validFrom||evidence.date>route.validUntil||
    !hhmm(route.exitFrom)||!hhmm(route.exitBefore))return null;

  const landed=Date.parse(evidence.date),exitMinute=minutes(evidence.localTime)+90;
  const localExit=landed+60_000*exitMinute, exitUtc=localExit-8*3_600_000;
  const looked=Date.parse(evidence.flightCheckedAt), expires=Date.parse(evidence.expiresAt);
  if(exitMinute<minutes(route.exitFrom)||exitMinute>=minutes(route.exitBefore)||
    evidence.expectedExitLocal!==new Date(localExit).toISOString().slice(0,16)||
    !(Date.parse(route.reviewedAt)<=looked&&looked<expires&&expires<=Date.parse(route.expiresAt)&&
      Date.parse(route.expiresAt)>exitUtc))return null;
  return Object.freeze({routeId:route.routeId,font:p.font,hotelName:p.hotelName,hotelPhone:p.hotelPhone,
    cnName:p.cnName,cnAddress:evidence.cnAddress,
    arrival:`${evidence.flight} - ${evidence.date} ${evidence.localTime} China time - ${airports[evidence.airport].name} (${evidence.airport}) ${evidence.terminal}`,
    hotelNote:"Hotel address checked; booking, desk hours and room hold not verified.",
    steps:Object.freeze([...p.steps]),sources:Object.freeze([evidence.transportSource,evidence.hotelSource])});
}
