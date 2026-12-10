// Production command: exact-origin only; bearer tokens from stdin, no token output.
import {readFileSync} from "node:fs";
const [action,id]=process.argv.slice(2);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const master=/^[a-f0-9]{64}$/, intake=/^iq1\.[a-f0-9]{64}$/, paid=/^li1\.[a-f0-9]{64}$/;
const summary=["health","queue","intake_queue"].includes(action);
const recover=["recover_claim","recover_publish","recover_hold"].includes(action);
if(!["status","review","claim","publish","hold","health","queue","intake_queue","recover_claim","recover_publish","recover_hold"].includes(action)||
 (summary?Boolean(id):!uuid.test(id??"")))process.exit(2);
async function call(step,auth,data){
 const url=new URL("https://www.goeast.ai/api/travel-cards/itinerary");
 const headers={authorization:"Bearer "+auth};
 const request={headers,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(24000)};
 if(["status","health","queue","intake_queue"].includes(step)){
  url.searchParams.set("view",step==="status"?"operator":step==="intake_queue"?"queue":step);
  if(step==="intake_queue")url.searchParams.set("state","submitted");
  if(step==="status")url.searchParams.set("id",id);
 }else{
  request.method="POST";headers["content-type"]="application/json";
  request.body=JSON.stringify({action:step,id,...data});
 }
 const res=await fetch(url,request);
 if(!res.ok)throw Error("Itinerary operator HTTP "+res.status);
 const out=await res.json();
 if(!summary&&(out.id!==id||!Number.isInteger(out.version)))throw Error("Invalid scoped response.");
 return out;
}
try{
 const {token,version,eventId,decision,draft,reason}=JSON.parse(readFileSync(0,"utf8"));
 if(typeof token!=="string"||(!master.test(token)&&(!(
  action==="status"&&(intake.test(token)||paid.test(token))||
  action==="review"&&intake.test(token)||
  ["claim","publish","hold"].includes(action)&&paid.test(token)
 ))))throw Error("Credential cannot perform action.");
 let out;
 if(recover){
  out=await call("recover_agent",token,{version});
  if(out.state!=="payment_review"){
   if(!paid.test(out.grant??"")||!uuid.test(out.event?.id??""))throw Error("No scoped grant.");
   const step=action.slice(8);
   if(out.state!==(step==="claim"?"queued":"claimed"))throw Error("Incorrect resumable order state.");
   out=await call(step,out.grant,{version:out.version,eventId:out.event.id,draft,reason});
  }
 }else out=await call(action,token,{version,eventId,decision,draft,reason});
 if(action==="health"){
  const {checkedAt,checkoutCreationUnknown,checkoutNeedsCheck,paidOpen,notificationNotAccepted,noticeAcceptedButUnclaimed,deliveryOverdue,paymentReview}=out;
  const {waiting,noticeNotAccepted,noticeAcceptedUnreviewed,oldestAt}=out.intake??{};
  if(![checkoutCreationUnknown,checkoutNeedsCheck,paidOpen,notificationNotAccepted,noticeAcceptedButUnclaimed,deliveryOverdue,paymentReview,waiting,noticeNotAccepted,noticeAcceptedUnreviewed].every(n=>Number.isInteger(n)&&n>=0)||
     waiting!==noticeNotAccepted+noticeAcceptedUnreviewed||(waiting===0?oldestAt!==null:!Number.isFinite(Date.parse(oldestAt))))throw Error("Invalid health response.");
  console.log(JSON.stringify({checkedAt,checkoutCreationUnknown,checkoutNeedsCheck,paidOpen,notificationNotAccepted,noticeAcceptedButUnclaimed,deliveryOverdue,paymentReview,
   intake:{waiting,noticeNotAccepted,noticeAcceptedUnreviewed,oldestAt}}));
 }else if(summary){
  if(!Array.isArray(out.items))throw Error("Invalid queue response.");
  console.log(JSON.stringify({items:out.items.map(({id,version,state,created_at})=>({id,version,state,created_at}))}));
 }else{
  const {state,mode,brief,offer,paidAt,reportPrepared,event,claimedAt,fulfilledAt}=out;
  console.log(JSON.stringify({id,version:out.version,state,mode,brief,offer,paidAt,reportPrepared,event,claimedAt,fulfilledAt}));
 }
}catch(e){
 console.error(/^Itinerary operator HTTP [1-5][0-9]{2}$/.test(e?.message??"")?e.message:"Could not verify the production itinerary request.");
 process.exitCode=1;
}
