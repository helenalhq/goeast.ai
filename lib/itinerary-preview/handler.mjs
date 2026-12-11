// Exact-order Preview fulfillment. There is no provider call or customer contact in this module.
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { submit, review, accept, deliver } from "../itinerary-pilot/flow.mjs";
import { paidReportAccess, recoverExactAgentTestOrder, verifyTestFulfillment } from "./creem-test.mjs";
import { renderItinerary } from "../itinerary-pilot/report.mjs";

const safety={"cache-control":"private, no-store","x-robots-tag":"noindex, nofollow","x-content-type-options":"nosniff"};
const json=(value,status=200)=>Response.json(value,{status,headers:safety});
const err=(status,error)=>json({error},status);
const uuid=(v)=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const sha=(v)=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const time=(iso)=>Date.parse(iso);
const day=(iso)=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(iso));
const operatorActions=new Set(["review","simulate_paid","claim","publish","revoke","hold","recover_agent"]);
const opAuth=(req,secret)=>{
 if(!secret||secret.length<32)return false;
 const want=Buffer.from("Bearer "+secret),got=Buffer.from(req.headers.get("authorization")??"");
 return got.length===want.length&&timingSafeEqual(got,want);
};
async function body(req){
 if(!req.body||req.headers.get("content-type")?.split(";")[0]!=="application/json")return null;
 const reader=req.body.getReader(), chunks=[];let size=0;
 for(;;){
  const next=await reader.read();if(next.done)break;
  size+=next.value.length;
  if(size>250_000){await reader.cancel();return null;}
  chunks.push(next.value);
 }
 try{const p=JSON.parse(Buffer.concat(chunks).toString("utf8"));return p&&typeof p==="object"&&!Array.isArray(p)?p:null;}catch{return null;}
}
function project(row,work,operator=false,liveNow){
 const {id,version,state}=row;
 const {brief,quote,digest,expiresAt,event,reason}=work;
 return {id,version,state,mode:work.testProduct?(work.paymentEnvironment??"creem_test"):"simulation_only",brief,reason,...(quote?{offer:{
   cents:quote.cents,currency:"USD",deliveryBy:quote.deliveryBy,expiresAt,digest,cities:quote.draft?.stays.map(s=>s.city)??brief.cities,...(quote.scope?{scope:quote.scope}:{}),
   ...(liveNow?{expired:!(time(expiresAt)>time(liveNow)),remainingMs:Math.max(0,time(expiresAt)-time(liveNow))||0}:{}),
 }}:{}),...(operator&&event?{event,paidAt:work.testSettlement?.paidAt,reportPrepared:Boolean(quote?.draft||work.agentFulfilledAt),claimedAt:work.agentClaimedAt,fulfilledAt:work.agentFulfilledAt}:{})};
}
async function agentHealth(p,product,now){
 const result=(await p.query(`
  with agent as (
   select state,test_transaction_id,packet::jsonb as x
   from itinerary_preview.requests
   where packet::jsonb#>>'{quote,fulfillment}' = 'agent'
     and packet::jsonb->>'testProduct' = $1
  ), checked as (
   select state,test_transaction_id,
     (x->>'acceptedAt')::timestamptz as accepted_at,
     (x#>>'{testSettlement,paidAt}')::timestamptz as paid_at,
     (x#>>'{quote,deliveryBy}')::timestamptz as due_at,
     nullif(x->>'noticeAccepted','') is not null as notice_accepted
   from agent
  )
  select
   count(*) filter (where state='test_creating' and accepted_at < $2::timestamptz-interval '10 minutes')::int as "checkoutCreationUnknown",
   count(*) filter (where state='test_checkout' and accepted_at < $2::timestamptz-interval '10 minutes')::int as "checkoutNeedsCheck",
   count(*) filter (where state in ('queued','claimed') and test_transaction_id is not null)::int as "paidOpen",
   count(*) filter (where state='queued' and not notice_accepted and paid_at < $2::timestamptz-interval '5 minutes')::int as "notificationNotAccepted",
   count(*) filter (where state='queued' and notice_accepted and paid_at < $2::timestamptz-interval '10 minutes')::int as "noticeAcceptedButUnclaimed",
   count(*) filter (where state in ('queued','claimed') and paid_at is not null and due_at <= $2::timestamptz)::int as "deliveryOverdue",
   count(*) filter (where state='payment_review' and test_transaction_id is not null)::int as "paymentReview"
  from checked
 `,[product,now])).rows[0];
 if(!result||Object.keys(result).length!==7||Object.values(result).some(n=>!Number.isInteger(n)))throw Error("Health summary unavailable");
 return {checkedAt:now,...result};
}
async function intakeHealth(p){
 const row=(await p.query(`
  select count(*)::int as waiting,
   count(*) filter (where nullif(packet::jsonb->>'intakeNoticeAccepted','') is null)::int as "noticeNotAccepted",
   min(coalesce((packet::jsonb->>'reopenedAt')::timestamptz,created_at)) as "oldestAt"
  from itinerary_preview.requests where state='submitted'
 `)).rows[0];
 if(!row||!Number.isInteger(row.waiting)||!Number.isInteger(row.noticeNotAccepted)||
    row.noticeNotAccepted<0||row.waiting<row.noticeNotAccepted||((row.oldestAt==null)!==(row.waiting===0)))
  throw Error("Intake health summary unavailable");
 return {waiting:row.waiting,noticeNotAccepted:row.noticeNotAccepted,
  noticeAcceptedUnreviewed:row.waiting-row.noticeNotAccepted,
  oldestAt:row.oldestAt==null?null:new Date(row.oldestAt).toISOString()};
}
function userText(v){
 return typeof v==="string"&&v.trim()&&!/[\p{Cc}\p{Cf}]/u.test(v)?v.trim():null;
}
function parseBrief(brief){
 const cities=brief?.cities?.map?.(userText);
 const fixed=brief?.fixed?.map?.((x,i)=>({id:"fixed-"+i,description:userText(x?.description)}));
 const goal=userText(brief?.goal);
 if(!cities?.length||cities.some(c=>!c)||!fixed||fixed.some(x=>!x.description)||!goal)throw Error("Fill in dates, cities and main goal.");
 return {start:brief.start,end:brief.end,cities,fixed,goal};
}
function scheduleIntake(p,work,version,grant,dispatch,schedule){
 if(!grant||!dispatch||!schedule)return;
 schedule(async()=>{
  let notice;
  try{notice=await dispatch({id:work.id,grant});}
  catch{console.warn("[itinerary-live] intake notice not accepted");return;}
  await p.query("update itinerary_preview.requests set packet=$3,updated_at=now() where id=$1 and version=$2 and state='submitted'",
   [work.id,version,JSON.stringify({...work,intakeNoticeAccepted:notice.id})]);
 });
}
async function emptyBody(req){
 if(!req.body)return true;
 const len=req.headers.get("content-length");
 if(len!==null&&len!=="0")return false;
 // Next may wrap an empty HTTP POST in an empty stream. Read one chunk,
 // not the request payload; fail closed if a body actually arrived.
 const reader=req.body.getReader();
 try{const part=await reader.read();if(part.done)return true;await reader.cancel();return false;}
 catch{return false;}
 finally{reader.releaseLock();}
}

// Isolated no-charge rehearsal. Disabled as soon as a merchant product is configured.
// Only one server-generated fixture can be saved; it is not anyone's real buyer order.
export async function itineraryIntakeSmoke(req,{origin,db,operator,id,expiresAt,now,notify,schedule}){
 const url=new URL(req.url),ts=now(),t=time(ts),view=url.searchParams.get("view");
 if(url.origin!==origin||origin!=="https://www.goeast.ai"||!uuid(id)||!Number.isSafeInteger(expiresAt)||!Number.isFinite(t)||t>=expiresAt||
    url.searchParams.get("id")!==id||[...url.searchParams.keys()].length!==2||
    (req.headers.has("origin")&&req.headers.get("origin")!==origin))return err(404,"Unavailable.");
 const grant="iq1."+createHmac("sha256",operator).update(JSON.stringify(["itinerary-live/intake-smoke/v1",id,expiresAt])).digest("hex");
 const write=req.method==="POST"&&view==="smoke-intake"&&opAuth(req,operator)&&await emptyBody(req);
 const read=req.method==="GET"&&view==="operator"&&opAuth(req,grant);
 if(!write&&!read)return err(404,"Unavailable.");
 const p=db();if(!p||!notify?.sendIntake||!schedule)return err(503,"Internal rehearsal unavailable.");
 try{
  if(read){
   const item=(await p.query("select id,version,state,nullif(packet::jsonb->>'intakeNoticeAccepted','') is not null as accepted from itinerary_preview.requests where id=$1 and owner_id=$1 and packet::jsonb->>'syntheticLaunchCheck'='true' and state='submitted'",[id])).rows[0];
   return item?json({id,version:item.version,state:item.state,syntheticLaunchCheck:true,noticeAccepted:item.accepted}):err(404,"Unavailable.");
  }
  const date=n=>day(new Date(t+n*86_400_000).toISOString());
  const w={...submit({start:date(45),end:date(50),cities:["Beijing","Shanghai"],fixed:[],goal:"Internal synthetic itinerary intake delivery check. No customer or payment."},{id,today:day(ts)}),syntheticLaunchCheck:true,intakeAt:ts};
  const row=(await p.query("insert into itinerary_preview.requests(id,owner_id,state,packet) values($1,$1,'submitted',$2) on conflict(id) do nothing returning id,version,state",[id,JSON.stringify(w)])).rows[0];
  if(!row)return err(409,"This single rehearsal already exists.");
  scheduleIntake(p,w,row.version,grant,notify.sendIntake,schedule);
  return json({id,version:row.version,state:row.state,syntheticLaunchCheck:true},201);
 }catch(e){console.warn("[itinerary-live] rehearsal failed",/^[A-Z0-9]{5}$/.test(e?.code??"")?e.code:"UNCLASSIFIED");return err(503,"Internal rehearsal unavailable.");}
}
/**
 * @param {Request} req
 * @param {{db:()=>any,buyer:(req:Request)=>Promise<string|null>,operatorToken?:string,now:()=>string,
 *   origin:string,intakeOpen?:boolean,schedule?:(work:()=>Promise<void>)=>void,notify?:{sendIntake?:(n:{id:string,grant:string})=>Promise<{id:string}>,canSend:(id:string)=>boolean,send:(n:{id:string,grant:string})=>Promise<{id:string}>},adapter?:ReturnType<typeof import("./creem-test.mjs").createTestAdapter>}} deps
 */
export async function previewHandler(req,{db,buyer,operatorToken,now,origin,adapter=null,notify,intakeOpen=true,schedule}){
 const url=new URL(req.url);
 if(!origin||url.origin!==origin)return err(404,"Itinerary Preview unavailable.");
 if(req.method==="POST"&&req.headers.has("origin")&&req.headers.get("origin")!==origin)return err(403,"Unavailable.");
 try{
  const write=req.method==="POST";
  const input=write?await body(req):null;
  if(write&&!input)return err(400,"Invalid request.");
  const action=input?.action;
  const view=url.searchParams.get("view");
  const op=write?operatorActions.has(action):["operator","health","queue"].includes(view);
  const scoped=op&&!opAuth(req,operatorToken);
  const auth=req.headers.get("authorization")??"";
  const quoteScope=scoped&&adapter?.mode==="prod"&&/^Bearer iq1\.[a-f0-9]{64}$/.test(auth);
  const paidScope=scoped&&(adapter?.mode==="prod"?/^Bearer li1\.[a-f0-9]{64}$/:/^Bearer qa1\.[a-f0-9]{64}$/).test(auth);
  if((scoped&&(["health","queue"].includes(view)||(!quoteScope&&!paidScope)||
     (write&&!(quoteScope?["review"]:["claim","publish","hold"]).includes(action))))||
     (!op&&write&&req.headers.get("origin")!==origin))return err(403,"Unavailable.");
  const owner=op?null:await buyer(req);
  if(!op&&!uuid(owner))return err(401,"Sign in to the Preview test account.");
  const p=db();if(!p)return err(503,"Itinerary Preview storage is not configured.");
  const ts=now(), today=day(ts), liveNow=adapter?.mode==="prod"?ts:undefined;
  if(!write&&view==="health"){
   if(!adapter)return err(404,"Test health unavailable.");
   const health=await agentHealth(p,adapter.product,ts);
   return json(adapter.mode==="prod"?{...health,intake:await intakeHealth(p)}:health);
  }
  if(!write&&view==="queue"){
   if(!adapter)return err(404,"Operator queue unavailable.");
   const stateFilter=url.searchParams.get("state");
   if(stateFilter!==null&&(adapter.mode!=="prod"||stateFilter!=="submitted"))return err(400,"Invalid queue filter.");
   const filter=stateFilter==="submitted"?"state='submitted'":"state in ('submitted','queued','claimed','payment_review')";
   const ordering=stateFilter==="submitted"?"coalesce((packet::jsonb->>'reopenedAt')::timestamptz,created_at)":"created_at";
   const items=(await p.query("select id,version,state,created_at from itinerary_preview.requests where "+filter+" order by "+ordering+",id limit 25")).rows;
   return json({items});
  }
  if(action==="submit"){
   if(!intakeOpen)return err(503,"New requests are not open. No payment has been taken.");
   let work;
   try{work=submit(parseBrief(input.brief),{id:randomUUID(),today});}
   catch{return err(422,"Enter travel dates, the cities in order, and what you want to decide.");}
   if(adapter?.mode==="prod")work.intakeAt=ts;
   const added=(await p.query("insert into itinerary_preview.requests(id,owner_id,state,packet) values($1,$2,'submitted',$3) returning id,version,state",
     [work.id,owner,JSON.stringify(work)])).rows[0];
   if(adapter?.mode==="prod")scheduleIntake(p,work,added.version,adapter.intakeGrant(work,ts),notify?.sendIntake,schedule);
   return json(project(added,work),201);
  }
  if(!write&&view==="mine"){
   const items=(await p.query("select id,state,created_at from itinerary_preview.requests where owner_id=$1 order by created_at desc limit 20",[owner])).rows;
   // Never claim an old download is available without a fresh payment check on its detail page.
   return json({items:items.map(({id,created_at,state})=>({id,createdAt:created_at,state:state==="ready"?"check_status":state}))});
  }
  const id=write?input.id:url.searchParams.get("id");
  if(!uuid(id))return err(404,"Request not found.");
  if(action==="recover_agent"){
   if(!Number.isInteger(input.version)||input.version<1)return err(400,"Current order version is required.");
   const recovery=await recoverExactAgentTestOrder(p,adapter,id,input.version,now);
   if(recovery.status!==200)return err(recovery.status,"No matching verified Test payment is eligible for recovery.");
   return json({...project(recovery.row,recovery.work,true),...(recovery.grant?{grant:recovery.grant}:{})});
  }
  const row=(await p.query("select id,version,state,packet from itinerary_preview.requests where id=$1 and ($2::uuid is null or owner_id=$2)",[id,owner])).rows[0];
  if(!row)return err(404,"Request not found.");
  const w=JSON.parse(row.packet);
  if(scoped){
   const grant=quoteScope?adapter?.intakeGrant(w,ts):adapter?.handoffGrant(w);
   if(!grant||(quoteScope?row.state!=="submitted":time(ts)>=time(w.quote.deliveryBy))||!opAuth(req,grant))
    return err(404,"Request not found.");
  }
  if(!write){
   // Don't present a Ready page while the exact payment is reversed or its
   // status cannot be verified. The buyer must not see an operator-only reason.
   const access=!op&&w.testProduct&&(row.state==="ready"||w.paymentBlock)
    ?await paidReportAccess(adapter,w,ts):null;
   if(view==="pdf"){
    const r=(await p.query("select pdf from itinerary_preview.requests where id=$1 and owner_id=$2 and state='ready' and version=$3 and packet::jsonb->>'paymentBlock' is null",[id,owner,row.version])).rows[0];
    if(!r?.pdf||(w.testProduct&&access!=="paid"))return err(409,"Your report is not ready.");
    return new Response(Buffer.from(r.pdf),{headers:{...safety,"content-type":"application/pdf","content-disposition":'attachment; filename="goeast-itinerary-preview.pdf"'}});
   }
   return json(project(access&&access!=="paid"?{...row,state:access}:row,w,op,liveNow));
  }
  if(input.version!==row.version)return err(409,"This request has changed. Refresh and try again.");
  if(action==="clarify"||action==="refresh_offer"){
   if(!liveNow)return err(400,"Invalid action.");
   if(w.testCheckout||w.testProduct||w.event||w.testSettlement)return err(409,"Check the existing checkout status. Please do not pay again.");
   if((action==="clarify"&&row.state!=="need_info")||
      (action==="refresh_offer"&&(!intakeOpen||row.state!=="quote_ready"||!(time(w.expiresAt)<=time(ts)))))
    return err(409,"This request is not ready for another review. Refresh its status first.");
   const brief=structuredClone(w.brief);
   if(action==="clarify"){
    const answer=userText(input.answer), question=userText(w.reason);
    if(!answer||answer.length>550||!question)return err(422,"Enter the requested detail in 550 characters or fewer.");
    brief.clarifications=[...(brief.clarifications??[]),{question,answer}];
   }
   // Keep the fixed bookings and original request. No payment or new mail is
   // sent. The independent intake queue picks up returned requests for review.
   const returned={state:"submitted",id,brief,submittedOn:w.submittedOn,intakeAt:ts,reopenedAt:ts};
   const saved=(await p.query(
    "update itinerary_preview.requests set version=version+1,state='submitted',packet=$4,updated_at=now() where id=$1 and owner_id=$2 and version=$3 and state=$5 and test_checkout_id is null and test_transaction_id is null and test_event_id is null returning id,version,state",
    [id,owner,row.version,JSON.stringify(returned),row.state])).rows[0];
   return saved?json(project(saved,returned,false,liveNow)):err(409,"Check the existing request status. No new checkout was created.");
  }
  let state, next={...w}, pdf=null;
  if(action==="review"){
   if(row.state!=="submitted")return err(409,"Only submitted requests can be reviewed.");
   if(adapter?.mode==="prod"&&input.decision?.kind==="quote")return err(422,"Only an agent scope may be offered.");
   try{
    const decision=input.decision;
    if(decision?.kind==="agent"&&(!adapter||!notify?.canSend(id)||time(decision.deliveryBy)>time(ts)+7_200_000))throw Error("Agent handoff not open");
    next=review(w,decision,{today,now:ts});state=next.state;
    if(state==="quote_ready"){
     // This is the simulated checkout offer window, not a trip-length/ticket coverage cap.
     const expiry=Math.min(time(ts)+3_600_000,time(next.quote.deliveryBy)-60_000);
     if(expiry<=time(ts)||next.quote.cents>100000||(adapter&&next.quote.cents!==adapter.cents))throw Error("Invalid offer window or amount");
     next.expiresAt=new Date(expiry).toISOString();
     if(next.quote.fulfillment!=="agent"){
      const sample=await renderItinerary(next.quote,today);
      if(sample.length>2_000_000)throw Error("Report exceeds preview storage limit");
     }
    }
   }catch{return err(422,"Review must cover the full trip and use a valid Preview offer.");}
  }else if(action==="accept"){
   if(adapter||row.state!=="quote_ready"||!sha(input.quoteDigest)||w.digest!==input.quoteDigest||
       time(ts)>=time(w.expiresAt)||input.acknowledged!==true)
     return err(409,"There is no current offer to accept.");
   try{next={...accept(w,{acknowledged:true,now:ts}),expiresAt:w.expiresAt};}
   catch{return err(409,"There is no current offer to accept.");}
   state="awaiting_simulation";
  }else if(action==="simulate_paid"){
   if(row.state!=="awaiting_simulation"||time(ts)>=time(w.expiresAt))return err(409,"No active simulated checkout.");
   state="queued";
   next.event={id:randomUUID(),orderId:id,mode:"simulation_only",recordedAt:ts,quoteDigest:w.digest};
  }else if(action==="claim"||action==="publish"||action==="hold"){
   if(row.state!==(action==="claim"?"queued":"claimed")||!uuid(input.eventId)||
     w.event?.id!==input.eventId||w.event?.orderId!==id||w.event?.quoteDigest!==w.digest||
     !["simulation_only","creem_test","creem_live"].includes(w.event?.mode)||time(ts)>=time(w.quote.deliveryBy)||
     (w.quote.fulfillment==="agent"&&!paidScope)||(action==="hold"&&w.quote.fulfillment!=="agent")||
      (w.event.mode!=="simulation_only"&&!await verifyTestFulfillment(adapter,w,ts)))return err(409,"This test order is not eligible for fulfillment.");
   if(action==="claim"){
    state="claimed";
    if(scoped)next.agentClaimedAt=ts;
   }else if(action==="hold"){
    state="payment_review";
    // Internal explanation stays in the order; buyer sees a fixed review state.
    const reason=userText(input.reason);
    if(!reason||reason.length>550)return err(422,"Describe the unresolved evidence.");
    next.reviewReason=reason;
   }else{
    try{
     const result=await deliver(w,{today,verifiedTest:w.event.mode!=="simulation_only",agentDraft:input.draft});
     if(result.pdf.length>2_000_000)throw Error("Report exceeds preview storage limit");
     pdf=Buffer.from(result.pdf);
    }catch{return err(422,"A complete revised itinerary with current evidence is required.");}
    if(scoped){
     if(time(now())>=time(w.quote.deliveryBy)||!await verifyTestFulfillment(adapter,w,now()))return err(409,"This test order is not eligible for fulfillment.");
     next.agentFulfilledAt=now();
     next.agentDraft=input.draft;
    }
    state="ready";
   }
  }else if(action==="revoke"){
   if(w.testProduct||!["queued","claimed","ready"].includes(row.state))return err(409,"No simulated settlement to revoke.");
   state="revoked";
  }else return err(400,"Invalid action.");
  // Compare and swap prevents competing claims, duplicate settlement/notifications, and stale publication.
  const changed=(await p.query(
    "update itinerary_preview.requests set version=version+1,state=$4,packet=$5,pdf=$6,updated_at=now() where id=$1 and version=$2 and ($3::uuid is null or owner_id=$3) returning id,version,state",
    [id,row.version,owner,state,JSON.stringify(next),pdf])).rows[0];
  return changed?json(project(changed,next,op,liveNow)):err(409,"This request has changed. Refresh and try again.");
 }catch(e){
  const code=typeof e?.code==="string"&&/^[A-Z0-9_]{2,48}$/.test(e.code)?e.code:
    /timeout/i.test(e?.message??"")?"TIMEOUT":"UNCLASSIFIED";
  console.warn("[itinerary-preview]",req.method,code);
  return err(503,"Itinerary Preview is temporarily unavailable.");
 }
}
