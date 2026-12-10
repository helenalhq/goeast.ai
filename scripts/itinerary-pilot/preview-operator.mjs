// Preview only; secrets are read from stdin and never printed.
import {readFileSync} from "node:fs";

const [action,id]=process.argv.slice(2);
if(!["status","review","claim","publish","hold"].includes(action)||
   !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id??"")){
 console.error("Expected status|review|claim|publish|hold and one Preview order UUID.");
 process.exit(2);
}
try {
 const {token,version,eventId,decision,draft,reason}=JSON.parse(readFileSync(0,"utf8"));
 const allowed=action==="review"?/^[a-f0-9]{64}$/:/^(?:qa1\.)?[a-f0-9]{64}$/;
 if(typeof token!=="string"||!allowed.test(token))throw Error("Invalid local credential.");
 const endpoint=new URL("https://preview.goeast.ai/api/travel-cards/itinerary");
 const headers={authorization:"Bearer "+token};
 const init={headers,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(24000)};
 if(action==="status"){
  endpoint.searchParams.set("view","operator");
  endpoint.searchParams.set("id",id);
 }else{
  init.method="POST";
  headers["content-type"]="application/json";
  init.body=JSON.stringify({action,id,version,eventId,decision,draft,reason});
 }
 const response=await fetch(endpoint,init);
 if(!response.ok){
  console.error("Preview operator HTTP "+response.status);
  process.exitCode=1;
 }else{
  const order=await response.json();
  if(order.id!==id||!Number.isInteger(order.version))throw Error("Wrong Preview response.");
  const {state,mode,brief,offer,paidAt,reportPrepared,event,claimedAt,fulfilledAt}=order;
  console.log(JSON.stringify({id,version:order.version,state,mode,brief,offer,paidAt,reportPrepared,event,claimedAt,fulfilledAt}));
 }
} catch {
 console.error("The Preview operator could not verify the selected order.");
 process.exitCode=1;
}
