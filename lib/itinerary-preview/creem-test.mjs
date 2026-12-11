// Shared exact-order payment enforcement; independently pinned Test and production adapters.
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { accept, deliver } from "../itinerary-pilot/flow.mjs";

const testOrigin="https://preview.goeast.ai", liveOrigin="https://www.goeast.ai";
const testBase="https://test-api.creem.io/v1/", liveBase="https://api.creem.io/v1/";
const api="/api/travel-cards/itinerary", cents=1990, currency="USD";
const knownOtherSkus=new Set(["prod_6MOYGOGV5LieGjAxTNG2PL","prod_5eQkM3omCtmI6d6yCICIcs","prod_25bklBZMAx6pBs06YhZw5f","prod_CQaW8e0RVmSiDN67vbxh6","prod_6mUIh9LkfcmjyuSLmfByO"]);
const knownTestItinerary="prod_4fHJRDS3Wa0pCjgnYgCWiR";
export const itineraryTestProductName="GoEast China Itinerary Check (Preview Test)";
export const itineraryLiveProductName="GoEast China Itinerary Review";
const cache={"cache-control":"private, no-store","x-robots-tag":"noindex, nofollow","x-content-type-options":"nosniff"};
const reply=(status,body)=>Response.json(body,{status,headers:cache});
const failure=(status,error)=>reply(status,{error});
const uuid=(v)=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
const sha=(v)=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const isRef=(v,p)=>typeof v==="string"&&v.startsWith(p)&&/^[A-Za-z0-9_]{8,84}$/.test(v);
const ref=(v)=>typeof v==="string"?v:v?.id;
const ms=(v)=>Number.isSafeInteger(v)?v:typeof v==="string"?Date.parse(v):NaN;
export function createTestAdapter(options){return createProviderAdapter(options,false);}
export function createLiveAdapter(options){return createProviderAdapter(options,true);}
function createProviderAdapter({enabled,product,apiKey,secret,fetcher=fetch},live){
 const mode=live?"prod":"test", workMode=live?"creem_live":"creem_test";
 const origin=live?liveOrigin:testOrigin, base=live?liveBase:testBase;
 const offerId=live?"goeast_itinerary_live_v1":"goeast_itinerary_test_v1";
 const name=live?itineraryLiveProductName:itineraryTestProductName;
 const keyFormat=live?/^creem_(?!test_)[A-Za-z0-9_-]{12,}$/:/^creem_test_[A-Za-z0-9_-]{12,}$/;
 if(enabled!==true||!isRef(product,"prod_")||knownOtherSkus.has(product)||(live&&product===knownTestItinerary)||
    typeof apiKey!=="string"||!keyFormat.test(apiKey)||typeof secret!=="string"||!(/^[!-~]{24,256}$/.test(secret)))return null;
 const success=id=>origin+"/china-travel-cards/itinerary?id="+id;
 const metadata=(id,digest)=>({offer_id:offerId,order_id:id,quote_digest:digest,payment_mode:mode});
 const linked=(c,row)=>c?.mode===mode&&ref(c.product)===product&&c.request_id===row.id&&
  Object.entries(metadata(row.id,row.digest)).every(([k,v])=>c.metadata?.[k]===v);
 const validUrl=c=>["https://checkout.creem.io/"+c.id,
  ...["https://www.creem.io","https://creem.io"].map(host=>host+(live?"/checkout/":"/test/checkout/")+product+"/"+c.id)].includes(c.checkout_url);
 async function call(path,payload){
  const r=await fetcher(base+path,{method:payload?"POST":"GET",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(7000),
   headers:{"x-api-key":apiKey,"content-type":"application/json"},...(payload?{body:JSON.stringify(payload)}:{})});
  if(!r.ok){
   const endpoint=path.split("?")[0];
   console.warn("[itinerary-test] provider HTTP status",endpoint,r.status);
   throw Error("Sandbox provider unavailable.");
  }
  return r.json();
 }
 async function verifyProduct(){
  const a=await call("products?product_id="+encodeURIComponent(product));
  return a.id===product&&a.name===name&&a.mode===mode&&a.billing_type==="onetime"&&a.price===cents&&a.currency===currency&&
    (!a.status||a.status==="active");
 }
 return {
  product,cents,origin,mode,workMode,offerId,verifyProduct,validUrl,
  intakeGrant(work,now){
   if(!live||!uuid(work?.id)||!work?.brief||!Number.isFinite(ms(work.intakeAt))||
      ms(now)<ms(work.intakeAt)||ms(now)>=ms(work.intakeAt)+86_400_000)return null;
   return "iq1."+createHmac("sha256",secret).update(JSON.stringify([
    "itinerary-live/intake/v1",product,work.id,work.intakeAt,work.brief,
   ])).digest("hex");
  },
  handoffGrant(work){
   if(work.quote?.fulfillment!=="agent"||work.event?.mode!==workMode||
      !uuid(work.id)||!uuid(work.event.id)||work.event.orderId!==work.id||
      work.event.quoteDigest!==work.digest||!sha(work.digest)||
      work.testProduct!==product||!isRef(work.testSettlement?.transactionId,"tran_"))return null;
   return (live?"li1.":"qa1.")+createHmac("sha256",secret)
     .update(JSON.stringify([live?"itinerary-live/agent/v1":"itinerary-preview/agent/v1",product,work.id,work.event.id,work.digest,work.testSettlement.transactionId,work.quote.deliveryBy]))
     .digest("hex");
  },
  authentic(bytes,signature){
   if(!sha(signature))return false;
   const expected=createHmac("sha256",secret).update(bytes).digest();
   return timingSafeEqual(expected,Buffer.from(signature,"hex"));
  },
  correlated(c,row){return linked(c,row);},
  async checkout(row){
   const c=await call("checkouts",{product_id:product,request_id:row.id,units:1,success_url:success(row.id),metadata:metadata(row.id,row.digest)});
   if(!linked(c,row)||c.status!=="pending"||!isRef(c.id,"ch_")||c.success_url!==success(row.id)||!validUrl(c))throw Error("Could not bind Test checkout.");
   return {checkoutId:c.id,url:c.checkout_url};
  },
  async inspectSettlement(row,signed,now){
   // Reversal results are allowed only after proving the exact accepted checkout,
   // order, transaction environment, one-time amount and provider timestamps.
   if(!isRef(row.checkoutId,"ch_"))return null;
   const c=await call("checkouts?checkout_id="+encodeURIComponent(row.checkoutId)),o=c?.order;
   if(!linked(c,row)||c.id!==row.checkoutId||c.status!=="completed"||!isRef(o?.id,"ord_")||!isRef(o?.transaction,"tran_")||
      (o.mode!=null&&o.mode!==mode)||ref(o.product)!==product||o.type!=="onetime"||o.currency!==currency||o.amount!==cents||
      (signed&&(signed.order?.id!==o.id||(signed.order?.transaction!=null&&signed.order.transaction!==o.transaction))))return null;
   const t=await call("transactions?transaction_id="+encodeURIComponent(o.transaction));
   const tax=t?.tax_amount??0,at=ms(t?.created_at);
   if(t?.id!==o.transaction||t.mode!==mode||ref(t.order)!==o.id||t.type!=="payment"||t.currency!==currency||t.amount!==cents||
      (t.product!=null&&ref(t.product)!==product)||(t.discount_amount??0)!==0||
      !Number.isSafeInteger(tax)||tax<0||t.amount_paid!==cents+tax||!Number.isFinite(at)||at<ms(row.acceptedAt)||at>ms(now))return null;
   const amount=t.refunded_amount??0;
   if(!Number.isSafeInteger(amount)||amount<0)return null;
   const state=t.status==="chargeback"?"payment_disputed":
    t.status==="refunded"?"payment_refunded":
    t.status==="partially_refunded"||amount>0?"payment_partial_refund":
    (t.status==="paid"&&o.status==="paid")?"paid":null;
   return state?{state,proof:{orderId:o.id,transactionId:t.id,paidAt:new Date(at).toISOString()}}:null;
  },
  async verifySettlement(row,signed,now){
   const result=await this.inspectSettlement(row,signed,now);
   return result?.state==="paid"?result.proof:null;
  },
 };
}
async function bytes(req){
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json"||!req.body)return null;
 const reader=req.body.getReader(),parts=[];let n=0;
 for(;;){
  const f=await reader.read();if(f.done)break;
  n+=f.value.length;if(n>96_000){await reader.cancel();return null;}
  parts.push(f.value);
 }
 return Buffer.concat(parts);
}
const packet=(row)=>JSON.parse(row.packet);
async function load(p,id,owner=null){
 return (await p.query("select id,state,version,packet,test_checkout_id,test_transaction_id from itinerary_preview.requests where id=$1 and ($2::uuid is null or owner_id=$2)",[id,owner])).rows[0]??null;
}

// Both paths authenticate the exact stored Test checkout and authoritative
// transaction before this write. Only one of them can create the work event.
async function recordExactTestSettlement(p,row,work,proof,ts,providerEventId){
 const deadlineMissed=ms(ts)>=ms(work.quote.deliveryBy);
 const late=ms(proof.paidAt)>=ms(work.expiresAt);
 const state=late||deadlineMissed||work.syntheticLaunchCheck===true?"payment_review":"queued";
 const settlement={...work,testSettlement:proof,...(state==="queued"?{event:{
  id:randomUUID(),orderId:row.id,mode:work.paymentEnvironment??"creem_test",quoteDigest:work.digest,recordedAt:ts,
 }}:{reviewReason:work.syntheticLaunchCheck===true?"Unexpected payment on a private no-charge rehearsal.":late?"Payment arrived after this offer expired.":"Payment was verified after the promised delivery deadline."})};
 const changed=(await p.query(
  "update itinerary_preview.requests set version=version+1,state=$4,packet=$5,test_transaction_id=$6,test_event_id=$7,updated_at=now() where id=$1 and version=$2 and test_checkout_id=$3 and test_transaction_id is null and state='test_checkout' returning id",
  [row.id,row.version,row.test_checkout_id,state,JSON.stringify(settlement),proof.transactionId,providerEventId])).rows[0];
 return Boolean(changed);
}

// An authorized QA operator can recover a known, bound Agent order even if
// Creem never called back or email cannot be received. No email/checkout/refund
// calls are reachable here. The grant still cannot read or update another order.
export async function recoverExactAgentTestOrder(p,adapter,id,version,now){
 if(!adapter)return {status:404};
 let row=await load(p,id);
 if(!row)return {status:404};
 if(row.version!==version)return {status:409};
 let work=packet(row), ts=now();
 if(work.quote?.fulfillment!=="agent"||work.testProduct!==adapter.product||
    !["test_checkout","queued","claimed","payment_review"].includes(row.state)||
    !isRef(row.test_checkout_id,"ch_")||row.test_checkout_id!==work.testCheckout?.checkoutId)return {status:409};
 if(row.state==="test_checkout"){
  const proof=await adapter.verifySettlement({...work,checkoutId:row.test_checkout_id},null,ts);
  if(!proof)return {status:409};
  if(!await recordExactTestSettlement(p,row,work,proof,now(),null))return {status:409};
  row=await load(p,id);
  if(!row)return {status:409};
  work=packet(row);
 }
 if(row.state==="payment_review")return {status:200,row,work};
 if(!["queued","claimed"].includes(row.state)||!await verifyTestFulfillment(adapter,work,now()))return {status:409};
 const fresh=await load(p,id);
 if(!fresh||fresh.version!==row.version||fresh.state!==row.state)return {status:409};
 if(ms(now())>=ms(work.quote.deliveryBy)){
  const parked={...work,reviewReason:"Verified Test payment is beyond the promised delivery deadline."};
  const changed=(await p.query(
   "update itinerary_preview.requests set version=version+1,state='payment_review',packet=$3,updated_at=now() where id=$1 and version=$2 and state in ('queued','claimed') returning id,version,state",
   [id,row.version,JSON.stringify(parked)])).rows[0];
  return changed?{status:200,row:changed,work:parked}:{status:409};
 }
 const grant=adapter.handoffGrant(work);
 return grant?{status:200,row,work,grant}:{status:409};
}

/**
 * @param {Request} req
 * @param {{origin:string, adapter:ReturnType<typeof createTestAdapter>, db:()=>any,
 *   buyer:(req:Request)=>Promise<string|null>, now:()=>string, notify?:{canSend:(id:string)=>boolean,send:(n:{id:string,grant:string})=>Promise<{id:string}>}, schedule?:(work:()=>Promise<void>)=>void, intakeOpen?:boolean,checkoutSmokeId?:string}} deps
 */
export async function testGatewayHandler(req,{origin,adapter,db,buyer,now,schedule,notify,intakeOpen=true,checkoutSmokeId}){

 const u=new URL(req.url);
 const checkout=adapter?.mode==="prod"?api+"/checkout":api+"/test-checkout";
 const webhook=adapter?.mode==="prod"?api+"/webhook":api+"/test-webhook";
 if(!adapter||origin!==adapter.origin||u.origin!==adapter.origin||req.method!=="POST"||u.search||
    ![checkout,webhook].includes(u.pathname))return failure(404,"Sandbox adapter disabled.");
 try{
  const raw=await bytes(req);
  if(!raw)return failure(400,"Invalid request.");
  const isHook=u.pathname===webhook;
  if(isHook&&!adapter.authentic(raw,req.headers.get("creem-signature")))return failure(401,"Invalid provider signature.");
  const input=JSON.parse(raw.toString("utf8"));
  const p=db(),ts=now();
  if(!p)return failure(503,"Test storage unavailable.");
  const wake=async(id)=>{
   const job=await load(p,id);
   if(!job)return;
   const packetData=packet(job);
   if(packetData.quote?.fulfillment==="agent"){
    if(job.state!=="queued"||packetData.noticeAccepted)return;
    if(!notify?.canSend(id))throw Error("Agent notification is not configured");
    if(ms(now())>=ms(packetData.quote.deliveryBy)||!await verifyTestFulfillment(adapter,packetData,now())){
     await p.query("update itinerary_preview.requests set state='payment_review',version=version+1,updated_at=now() where id=$1 and version=$2 and state='queued'",[id,job.version]);
     return;
    }
    const grant=adapter.handoffGrant(packetData);
    if(!grant)throw Error("Agent grant unavailable");
    const result=await notify.send({id,grant});
    if(typeof result?.id!=="string"||!result.id)throw Error("Agent notice not accepted");
    // Retries use the same provider idempotency key even if the write fails.
    await p.query("update itinerary_preview.requests set packet=$3,updated_at=now() where id=$1 and version=$2 and state='queued'",
     [id,job.version,JSON.stringify({...packetData,noticeAccepted:result.id})]);
   }else if(adapter.mode==="test")schedule?.(async()=>{await fulfillExactTestOrder(p,adapter,id,now);});
  };
  if(!isHook){
   const smoke=adapter.mode==="prod"&&!intakeOpen&&uuid(checkoutSmokeId)?checkoutSmokeId:null;
   if(!intakeOpen&&!smoke)return failure(503,"New checkout is unavailable.");
   if(req.headers.get("origin")!==origin)return failure(403,"Unavailable.");
   if(smoke&&input?.id!==smoke)return failure(404,"Request not found.");
   const owner=smoke??await buyer(req);
   if(!uuid(owner))return failure(401,"Sign in to Preview.");
   if(!uuid(input?.id))return failure(404,"Request not found.");
   const row=await load(p,input.id,owner);
   if(!row)return failure(404,"Request not found.");
   const work=packet(row);
   if(Boolean(work.syntheticLaunchCheck)!==Boolean(smoke))return failure(404,"Request not found.");
   if(!sha(input.quoteDigest)||work.digest!==input.quoteDigest||input.acknowledged!==true||
      work.quote?.cents!==adapter.cents||ms(ts)>=ms(work.expiresAt))return failure(409,adapter.mode==="prod"
       ?"This offer is no longer available. Refresh your request before trying to pay."
       :"No current exact Test offer.");
   if(adapter.mode==="prod"&&work.quote?.fulfillment!=="agent")return failure(409,"Agent quote required.");
   if(work.quote?.fulfillment==="agent"&&!notify?.canSend(input.id))return failure(503,"Preview fulfillment is unavailable.");
   if(row.state==="test_checkout"&&row.test_checkout_id===work.testCheckout?.checkoutId&&work.testCheckout?.product===adapter.product&&
      adapter.validUrl({id:row.test_checkout_id,checkout_url:work.testCheckout.url}))
    return reply(200,{mode:adapter.workMode,url:work.testCheckout.url});
   if(row.state!=="quote_ready"||row.version!==input.version)return failure(409,"Checkout needs review.");
   if(!await adapter.verifyProduct())return failure(503,"Dedicated Test item did not match.");
   // accept verifies the stored quote digest. No simulated or provider
   // settlement is implied by acceptance; independent provider confirmation is required.
   const {quote,brief,id,digest,submittedOn,acceptedAt}=accept(work,{acknowledged:true,now:ts});
   const accepted={id,brief,digest,quote,submittedOn,acceptedAt,state:"test_accepted",expiresAt:work.expiresAt,testProduct:adapter.product,paymentEnvironment:adapter.workMode,...(smoke?{syntheticLaunchCheck:true}:{})};
   // Reserve before calling Creem. A timeout after a request reached Creem is
   // intentionally review-only. Never silently retry creating another session.
   const reserved=(await p.query("update itinerary_preview.requests set version=version+1,state='test_creating',packet=$4,updated_at=now() where id=$1 and owner_id=$2 and version=$3 and state='quote_ready' returning version",
    [id,owner,row.version,JSON.stringify(accepted)])).rows[0];
   if(!reserved)return failure(409,"Checkout is already being prepared.");
   const ch=await adapter.checkout(accepted);
   const stored=(await p.query("update itinerary_preview.requests set version=version+1,state='test_checkout',packet=$4,test_checkout_id=$5,updated_at=now() where id=$1 and owner_id=$2 and version=$3 and state='test_creating' returning id",
    [id,owner,reserved.version,JSON.stringify({...accepted,testCheckout:{...ch,product:adapter.product}}),ch.checkoutId])).rows[0];
   return stored&&ms(now())<ms(work.expiresAt)?reply(200,{mode:adapter.workMode,url:ch.url}):failure(409,"Checkout is closed.");
  }
  if(["refund.created","dispute.created"].includes(input?.eventType)){
   const o=input.object,t=o?.transaction;
   if(!isRef(t?.id,"tran_")||!(o.mode===adapter.mode||t.mode===adapter.mode)||
     (o.mode!=null&&o.mode!==adapter.mode)||(t.mode!=null&&t.mode!==adapter.mode))return reply(200,{received:true,ignored:true});
   const exact=(await p.query(
    "select id,state,version,packet from itinerary_preview.requests where test_transaction_id=$1 and packet::jsonb->>'testProduct'=$2",
    [t.id,adapter.product])).rows[0];
   if(!exact)return reply(200,{received:true,ignored:true});
   const known=packet(exact);
   if(known.testSettlement?.transactionId!==t.id||
      (t.order!=null&&ref(t.order)!==known.testSettlement.orderId))return failure(409,"Reversal did not match the recorded payment.");
   const paymentBlock=known.paymentBlock==="payment_disputed"||input.eventType==="dispute.created"
    ?"payment_disputed":"payment_review";
   if(paymentBlock===known.paymentBlock)return reply(200,{received:true,replay:true});
   // Retain an old rendered report for internal audit; the buyer status and
   // download refuse it. Increment the version to defeat a competing publish.
   const saved=(await p.query(
    "update itinerary_preview.requests set version=version+1,state=$3,packet=$4,updated_at=now() where id=$1 and version=$2 returning id",
    [exact.id,exact.version,exact.state==="ready"?"ready":"payment_review",JSON.stringify({...known,paymentBlock})])).rows[0];
   return saved?reply(200,{received:true}):failure(503,"Reversal recording pending.");
  }
  if(input?.eventType!=="checkout.completed")return reply(200,{received:true,ignored:true});
  const c=input.object,id=c?.metadata?.order_id;
  // Creem delivers store-level completions. Acknowledge unrelated signed
  // sandbox purchases without reading or writing any of their records.
  if(c?.mode===adapter.mode&&c.metadata?.offer_id!==adapter.offerId&&ref(c.product)!==adapter.product)
   return reply(200,{received:true,ignored:true});
  if(!uuid(id)||!isRef(input.id,"evt_")||!isRef(c?.id,"ch_")||c.status!=="completed"||!isRef(c.order?.id,"ord_")||
     c.mode!==adapter.mode||ref(c.product)!==adapter.product)return failure(409,"Callback does not match Test Checkout.");
  const row=await load(p,id);
  if(!row)return failure(409,"Callback does not match Test Checkout.");
  const work=packet(row);
  if(work.testProduct!==adapter.product||!adapter.correlated(c,work))return failure(409,"Callback does not match the accepted quote.");
  if(row.state==="test_creating")return failure(503,"Checkout binding pending.");
  if(row.test_checkout_id!==c.id)return failure(409,"Callback does not match this checkout.");
  if(row.test_transaction_id&&work.testSettlement?.orderId===c.order.id&&
     (c.order.transaction==null||c.order.transaction===row.test_transaction_id)){
   if(["queued","test_fulfilling"].includes(row.state))await wake(id);
   return reply(200,{received:true,replay:true});
  }
  if(row.state!=="test_checkout")return failure(409,"Test order cannot be settled.");
  const proof=await adapter.verifySettlement({...work,checkoutId:row.test_checkout_id},c,ts);
  if(!proof)return failure(503,"Exact settlement evidence is not ready.");
  if(await recordExactTestSettlement(p,row,work,proof,now(),input.id)){
   const saved=await load(p,id);
   const queued=saved?.state==="queued";
   if(queued)await wake(id);
   return reply(200,{received:true,queued});
  }
  const after=await load(p,id);
  if(after?.test_transaction_id===proof.transactionId){
   if(["queued","test_fulfilling"].includes(after.state))await wake(id);
   return reply(200,{received:true,replay:true});
  }
  return failure(503,"Checkout binding pending.");
 }catch{return failure(503,"Test gateway could not verify the request.");}
}
export async function testFulfillmentJobs(p){
 const job=(await p.query("select id,version,packet from itinerary_preview.requests where state='queued' and test_transaction_id is not null order by updated_at,id limit 20")).rows;
 return job.map(row=>({id:row.id,version:row.version,event:packet(row).event})).filter(x=>x.event?.mode==="creem_test"&&x.event.orderId===x.id);
}
export async function paidReportAccess(adapter,work,now){
 if(!adapter||work.event?.mode!==adapter.workMode||work.testProduct!==adapter.product||
    !isRef(work.testCheckout?.checkoutId,"ch_")||!isRef(work.testSettlement?.transactionId,"tran_"))return "payment_checking";
 try{
  const result=await adapter.inspectSettlement({...work,checkoutId:work.testCheckout.checkoutId},null,now);
  const proof=result?.proof;
  if(!proof||proof.transactionId!==work.testSettlement.transactionId||proof.orderId!==work.testSettlement.orderId||
     proof.paidAt!==work.testSettlement.paidAt||ms(proof.paidAt)>=ms(work.expiresAt))return work.paymentBlock??"payment_checking";
  return result.state==="paid"?(work.paymentBlock??"paid"):result.state;
 }catch{return work.paymentBlock??"payment_checking";}
}
// Keep transient provider errors retriable for dispatch and recovery.
export async function verifyTestFulfillment(adapter,work,now){
 if(!adapter||work.event?.mode!==adapter.workMode||work.testProduct!==adapter.product||work.paymentBlock||
    !isRef(work.testCheckout?.checkoutId,"ch_")||!isRef(work.testSettlement?.transactionId,"tran_"))return false;
 const proof=await adapter.verifySettlement({...work,checkoutId:work.testCheckout.checkoutId},null,now);
 return !!proof&&proof.transactionId===work.testSettlement.transactionId&&proof.orderId===work.testSettlement.orderId&&
   proof.paidAt===work.testSettlement.paidAt&&ms(proof.paidAt)<ms(work.expiresAt);
}

// In sandbox only. The persisted row is the work item, not callback memory.
// Callback retries can recover an expired lease. A claim or publish still uses
// a version check, so at most one PDF is committed even when deliveries race.
export async function fulfillExactTestOrder(p,adapter,id,now){
 const row=await load(p,id);
 if(!row||!row.test_transaction_id||!["queued","test_fulfilling"].includes(row.state))return false;
 const work=packet(row),started=now();
 if(work.quote?.fulfillment==="agent"||work.event?.orderId!==id||work.event.mode!=="creem_test"||work.event.quoteDigest!==work.digest||
    (row.state==="test_fulfilling"&&ms(work.workerLeaseUntil)>ms(started)))return false;
 const updated={...work,workerLeaseUntil:new Date(ms(started)+120_000).toISOString()};
 const lock=(await p.query(
  "update itinerary_preview.requests set state='test_fulfilling',version=version+1,packet=$3,updated_at=now() where id=$1 and version=$2 and state in ('queued','test_fulfilling') returning version",
  [id,row.version,JSON.stringify(updated)])).rows[0];
 if(!lock)return false;
 async function finish(state,pdf=null){
  const changed=(await p.query("update itinerary_preview.requests set state=$3,version=version+1,pdf=$4,packet=$5,updated_at=now() where id=$1 and state='test_fulfilling' and version=$2 returning id",
   [id,lock.version,state,pdf,JSON.stringify(work)])).rows[0];
  return Boolean(changed)&&state==="ready";
 }
 try{
  if(ms(now())>=ms(work.quote.deliveryBy)||!await verifyTestFulfillment(adapter,work,now()))return finish("payment_review");
  let pdf;
  try{
   const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now()));
   pdf=Buffer.from((await deliver(work,{today,verifiedTest:true})).pdf);
  }catch{return finish("payment_review");}
  if(ms(now())>=ms(work.quote.deliveryBy)||!await verifyTestFulfillment(adapter,work,now()))return finish("payment_review");
  return finish("ready",pdf);
 }catch{
  return finish(ms(now())<ms(work.quote.deliveryBy)?"queued":"payment_review");
 }
}
