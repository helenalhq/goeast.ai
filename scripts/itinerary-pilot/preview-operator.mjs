// Preview only; credentials and recovery grants never go into command
// arguments, stdout, URLs, or storage managed by this tool.
import {readFileSync} from "node:fs";

const [action,id]=process.argv.slice(2);
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const operator=/^[a-f0-9]{64}$/, scoped=/^qa1\.[a-f0-9]{64}$/;
const recovery=["recover_claim","recover_publish","recover_hold"].includes(action);
if(!["health","status","review","claim","publish","hold","recover_claim","recover_publish","recover_hold"].includes(action)||
   (action==="health"?Boolean(id):!uuid.test(id??""))){
 console.error("Use health or status|review|claim|publish|hold|recover_claim|recover_publish|recover_hold with one Preview order UUID.");
 process.exit(2);
}
async function invoke(step,token,input){
 const endpoint=new URL("https://preview.goeast.ai/api/travel-cards/itinerary");
 const headers={authorization:"Bearer "+token};
 const init={headers,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(24000)};
 if(step==="status"||step==="health"){
  endpoint.searchParams.set("view",step==="health"?"health":"operator");
  if(step==="status")endpoint.searchParams.set("id",id);
 }else{
  init.method="POST";
  headers["content-type"]="application/json";
  init.body=JSON.stringify({action:step,id,...input});
 }
 const response=await fetch(endpoint,init);
 if(!response.ok)throw Error("Preview operator HTTP "+response.status);
 const result=await response.json();
 if(step!=="health"&&(result.id!==id||!Number.isInteger(result.version)))throw Error("Wrong Preview response.");
 return result;
}
try {
 const {token,version,eventId,decision,draft,reason}=JSON.parse(readFileSync(0,"utf8"));
 if(typeof token!=="string"||(!operator.test(token)&&((recovery||["review","health"].includes(action))||!scoped.test(token))))throw Error("Invalid local credential.");
 if(action==="health"){
  const h=await invoke("health",token);
  const {checkedAt,checkoutCreationUnknown,checkoutNeedsCheck,paidOpen,notificationNotAccepted,noticeAcceptedButUnclaimed,deliveryOverdue,paymentReview}=h;
  const counts=[checkoutCreationUnknown,checkoutNeedsCheck,paidOpen,notificationNotAccepted,noticeAcceptedButUnclaimed,deliveryOverdue,paymentReview];
  if(!Number.isFinite(Date.parse(checkedAt))||counts.some(n=>!Number.isInteger(n)||n<0))throw Error("No valid Preview counts.");
  console.log(JSON.stringify({checkedAt,checkoutCreationUnknown,checkoutNeedsCheck,paidOpen,notificationNotAccepted,noticeAcceptedButUnclaimed,deliveryOverdue,paymentReview}));
 }else{
  let order;
  if(recovery){
   order=await invoke("recover_agent",token,{version});
   if(order.state!=="payment_review"){
    if(!scoped.test(order.grant??"")||!uuid.test(order.event?.id??""))throw Error("No verified recovery grant.");
    const step=action.slice("recover_".length);
    const expected=step==="claim"?"queued":"claimed";
    if(order.state!==expected)throw Error("Order is not in the correct recovery state.");
    order=await invoke(step,order.grant,{version:order.version,eventId:order.event.id,draft,reason});
   }
  }else order=await invoke(action,token,{version,eventId,decision,draft,reason});
  const {state,mode,brief,offer,paidAt,reportPrepared,event,claimedAt,fulfilledAt}=order;
  console.log(JSON.stringify({id,version:order.version,state,mode,brief,offer,paidAt,reportPrepared,event,claimedAt,fulfilledAt}));
 }
}catch(e){
 const status=/^Preview operator HTTP [1-5][0-9]{2}$/.test(e?.message??"")?e.message:null;
 console.error(status??"The Preview operator could not verify the selected order.");
 process.exitCode=1;
}
