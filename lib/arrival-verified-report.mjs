// No merchant, authentication or deployment dependency. The caller supplies a
// stored server-owned evidence snapshot and its pinned reviewed registry edition.
import airports from "./arrival-airports.json" with {type:"json"};
import {arrivalExit,routeCoversExitDate,routeCoversExitTime} from "./arrival-exit-window.mjs";
const validLink=s=>{try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.hash;}catch{return false;}};

export function buildVerifiedArrivalReport(evidence,registry){
  if(!evidence||!registry?.version||evidence.registryVersion!==registry.version||!Array.isArray(registry.entries)||
    !Object.hasOwn(airports,evidence.airport)||!airports[evidence.airport].terminals.includes(evidence.terminal)||
    !/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(evidence.flight??"")||
    !validLink(evidence.flightSource)||!validLink(evidence.hotelSource)||!validLink(evidence.transportSource))return null;
  const routes=registry.entries.filter(e=>e?.airport===evidence.airport&&e.terminal===evidence.terminal&&
    e.branch===evidence.branch&&e.routeId===evidence.routeId);
  if(routes.length!==1)return null;
  const [route]=routes,p=route.report;
  if(!p?.font||!p.hotelName||!p.hotelPhone||!p.cnName||!Array.isArray(p.steps)||
    p.steps.length<3||p.steps.length>5||p.steps.some(s=>typeof s!=="string"||s.length<8||s.length>240)||
    route.cnAddress!==evidence.cnAddress||route.hotelUrl!==evidence.hotelSource||route.evidenceUrl!==evidence.transportSource)return null;

  const exit=arrivalExit(evidence.date,evidence.localTime);
  const looked=Date.parse(evidence.flightCheckedAt), expires=Date.parse(evidence.expiresAt);
  if(!exit||!routeCoversExitTime(route,exit)||!routeCoversExitDate(route,exit)||
    evidence.expectedExitLocal!==exit.localStamp||
    !(Date.parse(route.reviewedAt)<=looked&&looked<expires&&expires<=Date.parse(route.expiresAt)&&
      Date.parse(route.expiresAt)>exit.utcMs))return null;
  return Object.freeze({routeId:route.routeId,font:p.font,hotelName:p.hotelName,hotelPhone:p.hotelPhone,
    cnName:p.cnName,cnAddress:evidence.cnAddress,
    arrival:`${evidence.flight} - ${evidence.date} ${evidence.localTime} China time - ${airports[evidence.airport].name} (${evidence.airport}) ${evidence.terminal}`,
    hotelNote:"Hotel address checked; booking, desk hours and room hold not verified.",
    steps:Object.freeze([...p.steps]),sources:Object.freeze([evidence.transportSource,evidence.hotelSource])});
}
