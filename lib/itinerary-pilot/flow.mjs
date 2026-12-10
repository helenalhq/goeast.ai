import { createHash } from "node:crypto";
import { renderItinerary } from "./report.mjs";
import { isReservationPolicy } from "./rail-booking.mjs";

const DAY=86_400_000;
const invariant=(test,message)=>{if(!test)throw new Error(message);};
function date(s) {
  if(typeof s!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;
  const n=Date.parse(s+"T00:00:00Z");
  return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s?n:NaN;
}
const instant=(s)=>typeof s==="string"&&s.endsWith("Z")?Date.parse(s):NaN;
const text=(s)=>typeof s==="string"&&s.trim().length>0&&!/[\p{Cc}\p{Cf}]/u.test(s);
const strings=(a)=>Array.isArray(a)&&a.every(text);
const list=(a)=>Array.isArray(a)?a:[];
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
const digest=(v)=>createHash("sha256").update(JSON.stringify(v)).digest("hex");
function publicUrl(s){
  try{const u=new URL(s);return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&!u.hash&&u.hostname.includes(".");}
  catch{return false;}
}
function ruleSet(draft,brief,today) {
  const verified=date(today), start=date(brief.start), end=date(brief.end);
  invariant(Number.isFinite(verified)&&draft&&text(draft.summary),"Missing review date or summary");
  invariant(Array.isArray(draft.sources)&&draft.sources.length,"Research sources required");
  const sources=new Map();
  for(const s of draft.sources) {
    invariant(s&&text(s.id)&&s.id!=="brief"&&!sources.has(s.id)&&text(s.title)&&publicUrl(s.url)&&["route","dated_transport","venue","airport","hotel","rule"].includes(s.kind),"Invalid evidence entry");
    invariant(date(s.checkedOn)<=verified&&date(s.validThrough)>=verified,"Evidence freshness requires recheck");
    sources.set(s.id,s);
  }
  const covered=(ids)=>strings(ids)&&ids.length>0&&ids.every(id=>sources.has(id));
  const stays=list(draft.stays), legs=list(draft.legs), kept=list(draft.fixed), dropped=list(draft.dropped);
  invariant(stays.length&&stays[0].from===brief.start&&stays.at(-1).to===brief.end&&stays.every((s,i)=>text(s.city)&&text(s.why)&&date(s.to)>date(s.from)&&(i===0||stays[i-1].to===s.from)),"Overnight coverage is incomplete");
  const submittedCities=new Set(brief.cities), finalCities=new Set(stays.map(s=>s.city));
  const droppedNames=new Set(dropped.map(s=>s.city));
  invariant(droppedNames.size===dropped.length&&dropped.every(x=>submittedCities.has(x.city)&&!finalCities.has(x.city)&&text(x.reason))&&[...submittedCities].every(x=>finalCities.has(x)||droppedNames.has(x)),"Input destination silently dropped");
  invariant(legs.length===stays.length-1,"Transfer count does not cover every stay");
  for (let i=0;i<legs.length;i++) {
    const l=legs[i];
    invariant(l.date===stays[i+1].from&&l.from===stays[i].city&&l.to===stays[i+1].city&&text(l.fromStation)&&text(l.toStation)&&["Train","Flight","Coach","Car","Ferry"].includes(l.mode),"Transfer station or date is incomplete");
    invariant(covered(l.sourceIds)&&text(l.action)&&text(l.backup),"Transfer needs evidence, an action and a fallback");
    if(l.status==="confirmed_on_date"){
      invariant(l.sourceIds.some(id=>{const s=sources.get(id);return s.kind==="dated_transport"&&s.serviceDate===l.date&&s.fromStation===l.fromStation&&s.toStation===l.toStation&&s.service===l.service;})&&text(l.service),"Dated transport requires matching operator evidence");
    }else{
      invariant(l.status==="route_only"&&!l.service&&date(l.verifyOn)>=verified&&date(l.verifyOn)<=date(l.date)&&l.sourceIds.some(id=>["route","airport"].includes(sources.get(id).kind)),"A route-only transfer needs a recheck date and no claimed train number");
    }
    if(l.reservationSourceId!=null)invariant(l.sourceIds.includes(l.reservationSourceId)&&
      isReservationPolicy(l,sources.get(l.reservationSourceId)),"This leg does not match the verified reservation policy");
  }
  invariant(same(kept.map(x=>x.id),brief.fixed.map(x=>x.id))&&kept.every((x,i)=>x.action===brief.fixed[i].description&&same(x.sourceIds??[],["brief"])),"Fixed booking changed or omitted");
  const days=list(draft.days);
  invariant(days.length===(end-start)/DAY+1&&days.every((d,i)=>{
    const n=date(d.date);
    const stay=stays.find(s=>date(s.from)<=n&&n<date(s.to))??stays.at(-1);
    return n===start+i*DAY&&d.city===stay.city&&text(d.plan);
  }),"Daily plan lacks full date/city coverage");
  const bookings=list(draft.bookings);
  invariant(bookings.length&&bookings.every((b,i)=>date(b.date)>=verified&&date(b.date)<=end&&text(b.task)&&covered(b.sourceIds)&&(i===0||date(b.date)>=date(bookings[i-1].date))),"Booking checklist needs chronological, evidenced actions");
}
export function submit(brief,{id,today}) {
  invariant(brief&&text(id)&&date(brief.start)>=date(today)&&date(brief.end)>date(brief.start)&&strings(brief.cities)&&brief.cities.length&&text(brief.goal)&&Array.isArray(brief.fixed),"Trip dates, stops and purpose are required");
  invariant(brief.fixed.every(x=>x&&text(x.id)&&text(x.description))&&new Set(brief.fixed.map(x=>x.id)).size===brief.fixed.length,"Fixed booking IDs must be unique");
  return {state:"submitted",id,brief:structuredClone(brief),submittedOn:today};
}
export function review(work,decision,{today,now}) {
  invariant(work?.state==="submitted","Review requires a submitted trip");
  if(decision.kind==="need_info"||decision.kind==="unavailable") {
    invariant(text(decision.reason),"Explain the unresolved item");
    return {...work,state:decision.kind,reason:decision.reason};
  }
  invariant(["quote","agent"].includes(decision.kind)&&Number.isSafeInteger(decision.cents)&&decision.cents>0&&instant(decision.deliveryBy)>instant(now),"Valid price and delivery time are required");
  if(decision.kind==="agent"){
    invariant(text(decision.scope)&&decision.scope.length<=550&&decision.draft==null,"An agent offer needs scope, not a prewritten report");
    const quote={id:work.id,brief:structuredClone(work.brief),scope:decision.scope,cents:decision.cents,deliveryBy:decision.deliveryBy,fulfillment:"agent"};
    return {...work,state:"quote_ready",quote,digest:digest(quote)};
  }
  ruleSet(decision.draft,work.brief,today);
  const quote={id:work.id,brief:structuredClone(work.brief),draft:structuredClone(decision.draft),cents:decision.cents,deliveryBy:decision.deliveryBy};
  return {...work,state:"quote_ready",quote,digest:digest(quote)};
}
export function accept(work,{acknowledged,now}) {
  invariant(work?.state==="quote_ready"&&acknowledged===true&&digest(work.quote)===work.digest,"No eligible quote");
  invariant(instant(now)<instant(work.quote.deliveryBy),"Quote expired");
  return {...structuredClone(work),state:"accepted_preview",acceptedAt:now,payment:"not_charged"};
}
export async function deliver(work,{today,verifiedTest=false,agentDraft=null}) {
  const simulated=work?.state==="accepted_preview"&&work.payment==="not_charged";
  const sandbox=verifiedTest===true&&work?.state==="test_accepted"&&["creem_test","creem_live"].includes(work.event?.mode);
  invariant((simulated||sandbox)&&digest(work.quote)===work.digest,"Delivery requires an accepted, unmodified preview quote");
  const agent=work.quote.fulfillment==="agent";
  const quote=agent?{...work.quote,draft:agentDraft}:work.quote;
  if(agent){
    const paidDay=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(work.testSettlement?.paidAt));
    invariant(sandbox&&Array.isArray(agentDraft?.sources)&&agentDraft.sources.every(s=>date(s.checkedOn)>=date(paidDay)),"Agent report requires freshly checked evidence after a verified Test payment");
  }
  ruleSet(quote.draft,quote.brief,today);
  const pdf=await renderItinerary(quote,today,{customerCopy:work.event?.mode==="creem_live"});
  return {state:"delivered",id:work.id,payment:"not_charged",pdf};
}
