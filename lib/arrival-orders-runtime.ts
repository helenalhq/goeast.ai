import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { checkServerIdentity } from "node:tls";
import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { SUPABASE_PROD_ROOT_2021_CA } from "./decision-supabase-ca";
import { createClient } from "./supabase/server";
import { ARRIVAL_PREVIEW_EMAIL, arrivalPreviewAuthOptions, arrivalPreviewRequest, createArrivalPreviewClient } from "./arrival-preview-auth";
import { checkoutMetadata, isCreemMode, isId, normalizeTrip, OFFER, LIVE_AUTOMATIC_OFFER, PRICE_CENTS, providerId, packetTemplate, reportTrip, returnUrl, shanghaiDay, signedEvent, validateQuote, verifyCheckout, verifyFreshEvidence, verifyPacket, verifyPaid } from "./arrival-order-binding.mjs";
import { sql } from "./arrival-order-sql.mjs";
import airports from "./arrival-airports.json";
import { ARRIVAL_LIVE_PRODUCT, arrivalIntakeOpen, arrivalNoticeSettings } from "./arrival-live-release";

type Phase = "test" | "live";
type Config = {mode:Phase;origin:string;product:string;key:string;secret:string;dsn:URL; operatorId:string; operatorToken:string; testBuyer:string};
type Trip = {date:string;flight:string;hotel:string;airport:keyof typeof airports;preferences:string[]};
type Verified = {hotel:string;terminal:string;localTime:string;automaticDelivery?:unknown};
type Row = QueryResultRow & {
  id:string;version:number;state:string;trip:Trip;verified:Verified|null;product:string;subtotal:number;currency:string;
  checkout_started_at:Date|null; checkout_id:string|null;checkout_url:string|null;quote_expires:Date|null;due_at:Date|null;
  provider_order:string|null;transaction_id:string|null;paid_at:Date|null;
};
const bodyMax = 3_800_000;
const TERMS = "arrival-terms-v1";
const headers={"cache-control":"private, no-store","x-robots-tag":"noindex, nofollow","x-content-type-options":"nosniff"};
const json=(data:unknown,status=200)=>Response.json(data,{status,headers});
const error=(status:number)=>json({ error: ({400:"Invalid request",401:"Sign in required",403:"Not available",404:"Not found",409:"Order is not ready for this action",413:"Request is too large",429:"Too many submissions. Your existing orders are still available.",503:"Temporarily unavailable; try again later"} as Record<number,string>)[status]??"Unavailable"},status);

type ConfigIssue="environment"|"creem_key"|"signing_secret"|"operator_config"|"origin_or_product"|"database_config"|
  "database_url_missing"|"database_url_unparseable"|"database_project"|"database_protocol"|"database_role"|
  "database_pooler_host"|"database_port"|"database_name"|"database_options"|"database_password_missing";
function parseConfig():Config|ConfigIssue {
  const v=process.env, mode=v.VERCEL_ENV==="preview"&&v.ARRIVAL_ORDERS_MODE==="test"?"test":
    v.VERCEL_ENV==="production"&&v.ARRIVAL_ORDERS_MODE==="live"&&v.ARRIVAL_ORDERS_LIVE_APPROVED==="yes"?"live":null;
  if(!mode) return "environment";
  const origin=v.ARRIVAL_ORDERS_ORIGIN??"", product=v.ARRIVAL_ORDERS_PRODUCT??"", key=v.ARRIVAL_ORDERS_CREEM_KEY??"", secret=(mode==="test"&&origin==="https://preview.goeast.ai"?v.ARRIVAL_CREEM_TEST_WEBHOOK_SECRET:v.ARRIVAL_ORDERS_CREEM_SIGNING_SECRET)??"";
  const operatorId=v.ARRIVAL_ORDERS_OPERATOR_ID??"",operatorToken=v.ARRIVAL_ORDERS_OPERATOR_TOKEN??"",testBuyer=v.ARRIVAL_ORDERS_TEST_BUYER??"";
  if(!providerId(product,"prod_") || !(mode==="test"?/^https:\/\/(?:preview\.goeast\.ai|go-east-[a-z0-9-]+\.vercel\.app)$/.test(origin):origin==="https://www.goeast.ai")) return "origin_or_product";
  if(!key.startsWith(mode==="test"?"creem_test_":"creem_") || (mode==="live"&&key.startsWith("creem_test_"))) return "creem_key";
  if(secret.length<24) return "signing_secret";
  if(!isId(operatorId) || operatorToken.length<32 || (mode==="test"&&!isId(testBuyer))) return "operator_config";
  if(!v.ARRIVAL_ORDERS_DB_URL) return "database_url_missing";
  try {
    const dsn=new URL(v.ARRIVAL_ORDERS_DB_URL);
    const project=v.ARRIVAL_ORDERS_DB_PROJECT??"";
    if(!/^[a-z0-9]{20}$/.test(project)||(mode==="live"&&project!=="vdmpcrgpvjeuozbalbpt")) return "database_project";
    if(dsn.protocol!=="postgresql:") return "database_protocol";
    if(dsn.username!=="goeast_arrival_orders_runtime."+project) return "database_role";
    if(!/^aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(dsn.hostname)) return "database_pooler_host";
    if(dsn.port!=="6543") return "database_port";
    if(dsn.pathname!=="/postgres") return "database_name";
    if(dsn.search||dsn.hash) return "database_options";
    if(!dsn.password) return "database_password_missing";
    // No route for a sandbox adapter to point at the known production project.
    if(mode==="test"&&!arrivalPreviewAuthOptions()) return "database_config";
    if(mode==="live"&&product!==ARRIVAL_LIVE_PRODUCT) return "origin_or_product";
    return {mode,origin,product,key,secret,dsn,operatorId,operatorToken,testBuyer};
  } catch{return "database_url_unparseable";}
}
function config():Config|null {
  const result=parseConfig();
  return typeof result==="string"?null:result;
}
export const arrivalOrdersVisible=()=>config()!==null;
function multiAirportIntake(mode:Phase){
  return mode==="test" || process.env.ARRIVAL_ORDERS_FIVE_CITY==="yes";
}
// Discovery describes the free guides, not availability of paid reports.
export function arrivalFiveCityVisible(){ return true; }

// The legacy manual flow is test-only. Keep production credentials usable for
// existing orders, signed payment/refund events and their fulfillment.
function legacyNewOrdersOpen(cfg:Config){ return cfg.mode==="test"; }

let pool:{key:string;value:Pool}|undefined;
function db(cfg:Config){
  if(pool?.key===cfg.dsn.href) return pool.value;
  if(pool) throw new Error("Arrival database configuration changed");
  const value=new Pool({host:cfg.dsn.hostname,port:6543,user:cfg.dsn.username,password:decodeURIComponent(cfg.dsn.password),
    database:"postgres",ssl:{ca:SUPABASE_PROD_ROOT_2021_CA,rejectUnauthorized:true,checkServerIdentity},
    max:2,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7500});
  value.on("error",()=>console.warn("[arrival-orders] idle database connection error"));
  pool={key:cfg.dsn.href,value};
  return value;
}

async function transaction<T>(cfg:Config, run:(client:PoolClient)=>Promise<T>){
  const client=await db(cfg).connect();
  let committed=false;
  try{
    await client.query("BEGIN");
    await client.query("SET LOCAL search_path=pg_catalog");
    await client.query("SET LOCAL lock_timeout='3s'");
    const value=await run(client);
    await client.query("COMMIT");
    committed=true;
    return value;
  }finally{client.release(!committed);}
}
async function one<T extends QueryResultRow>(client:PoolClient,statement:string,values:unknown[]){
  return (await client.query<T>(statement,values)).rows[0]??null;
}

type NoticeStage="quote"|"paid"|"buyer_quote"|"buyer_ready"|"paid_held";
const verifiedMailbox=/^[^\s@<>]+@[^\s@<>]+$/;
function noticeConfig(cfg:Config){
  return arrivalNoticeSettings(cfg.mode,cfg.origin);
}
type NoticeDelivery=NonNullable<ReturnType<typeof noticeConfig>>;
async function sendNotice(delivery:NoticeDelivery, subject:string, text:string, key:string, recipient=delivery.to){
  try {
    const response=await fetch("https://api.resend.com/emails",{method:"POST",redirect:"error",signal:AbortSignal.timeout(2500),
      headers:{authorization:"Bearer "+delivery.key,"content-type":"application/json","Idempotency-Key":key},
      body:JSON.stringify({from:"goeast@chinamed.cc",to:[recipient],subject,text})});
    if(response.ok){
      const value=(await response.json()).id;
      if(isId(value)) return value;
    }
  }catch{/* Use the same idempotency key if the provider outcome is unknown. */}
  return null;
}
async function tryNotice(cfg:Config,id:string,stage:NoticeStage){
  const delivery=noticeConfig(cfg);
  if(!delivery) return false;
  try {
    if(stage==="buyer_quote"&&!legacyNewOrdersOpen(cfg)) return false;
    if((stage==="buyer_ready"||stage==="paid_held")&&cfg.mode!=="live") return false;
    const claim=await transaction(cfg,async c=>{
      const row=await one<{attempts:number}>(c,sql.claimNotice,[id,stage]);
      if(!row) return null;
      const recipient=stage==="buyer_ready"
        ? (await one<{email:string|null}>(c,sql.claimedReadyRecipient,[id,row.attempts]))?.email
        : stage==="buyer_quote"&&cfg.mode==="live"
          ? (await one<{email:string|null}>(c,sql.claimedQuoteRecipient,[id,row.attempts]))?.email
          : delivery.to;
      return {...row,recipient};
    });
    if(!claim) return false;
    const key="arrival-orders-"+delivery.mode+"-"+stage+"-"+id;
    let receipt:string|null=null;
    if(stage==="buyer_quote"){
      if(claim.recipient&&claim.recipient.length<=254&&verifiedMailbox.test(claim.recipient) && !/\p{C}/u.test(claim.recipient)){
        const subject=(cfg.mode==="test"?"[TEST] ":"")+"Your GoEast Arrival Check quote is ready";
        const link=cfg.origin+"/shanghai-arrival-check/order?id="+encodeURIComponent(id);
        const message="Your GoEast Arrival Check quote is ready. You haven’t been charged.\n\n"+
          "Review your quote and delivery time: "+link+"\n\n"+
          "Sign in with the same GoEast account. Continue to checkout only if you want to accept the quote. "+
          "If you didn’t request this quote, you can ignore this email.";
        receipt=await sendNotice(delivery,subject,message,key,claim.recipient);
      }
    }else if(stage==="buyer_ready"){
      if(claim.recipient&&claim.recipient.length<=254&&verifiedMailbox.test(claim.recipient)&&!/\p{C}/u.test(claim.recipient)){
        const link=cfg.origin+"/shanghai-arrival-check/order?id="+encodeURIComponent(id);
        receipt=await sendNotice(delivery,"Your GoEast Arrival Check is ready",
          "Your arrival report and offline address card are ready. Sign in with the account you used to order:\n\n"+link,key,claim.recipient);
      }
    }else if(stage==="paid_held"){
      receipt=await sendNotice(delivery,delivery.prefix+" Payment needs review "+id,
        "GoEast recorded a verified payment but could not automatically deliver the report. Check this order in the protected order queue. Do not request a second payment. Verify payment and refund status in Creem before taking action.",key);
    }else{
      receipt=await sendNotice(delivery,delivery.prefix+" "+(stage==="quote"?"Quote":"Paid")+" "+id,
        "Internal GoEast "+delivery.mode+" notice. Verify the order ID and stage against the protected order queue.",key);
    }
    await transaction(cfg,c=>c.query(sql.noticeReceipt,[id,stage,claim.attempts,receipt]));
    return receipt!==null;
  } catch {
    console.warn("[arrival-orders] notice pending");
    return false;
  }
}

async function bounded(req:Request,max:number){
  const size=req.headers.get("content-length");
  if(size!==null&&(!/^\d+$/.test(size)||Number(size)>max)) return null;
  const reader=req.body?.getReader();
  if(!reader) return Buffer.alloc(0);
  const parts:Uint8Array[]=[];
  let total=0;
  try {
    while(true){const next=await reader.read();if(next.done)break;total+=next.value.length;if(total>max){await reader.cancel();return null;}parts.push(next.value);}
    return Buffer.concat(parts,total);
  } finally {reader.releaseLock();}
}
async function body(req:Request,max=8192){
  if(req.headers.get("content-type")?.split(";")[0]!=="application/json") return null;
  const bytes=await bounded(req,max);
  if(!bytes) return null;
  try {const v=JSON.parse(bytes.toString("utf8"));return v&&typeof v==="object"&&!Array.isArray(v)?v:null;} catch{return null;}
}
async function buyer(cfg:Config,writable=false){
  const client=cfg.mode==="test"?await createArrivalPreviewClient(writable):await createClient();
  const user=(await client?.auth.getUser())?.data.user;
  return user&&isId(user.id)&&(cfg.mode!=="test"||user.id===cfg.testBuyer)?user.id:null;
}
export async function arrivalPageAccess(host:string|null){
  const cfg=config();
  if(!cfg||host!==new URL(cfg.origin).host) return null;
  const user=await buyer(cfg), live=user?await liveAutomaticAccess(cfg):null;
  return {test:cfg.mode==="test",intakeOpen:legacyNewOrdersOpen(cfg)||live?.quoteOpen===true,buyer:user,fiveCity:!!live||multiAirportIntake(cfg.mode)};
}
export async function arrivalPublicOrderingOpen(host:string|null){
  if(host!=="www.goeast.ai")return false;
  const cfg=config();
  return cfg?.mode==="live"&&(await liveAutomaticAccess(cfg))?.quoteOpen===true;
}
function liveRegistry(){
  const raw=process.env.ARRIVAL_ORDERS_LIVE_REPORT_REGISTRY;
  if(!raw||raw.length>75_000)return null;
  try{
    const parsed=JSON.parse(raw);
    const edition=(entry:any)=>typeof entry?.version==="string"&&entry.version&&Array.isArray(entry.entries)&&entry.entries.length;
    if(edition(parsed))return {registry:parsed,previousRegistry:null,digest:createHash("sha256").update(raw).digest("hex")};
    if(parsed?.format!=="arrival-registry-rollover-v1"||!edition(parsed.active)||!edition(parsed.previous)||
      parsed.active.version===parsed.previous.version)return null;
    return {registry:parsed.active,previousRegistry:parsed.previous,digest:createHash("sha256").update(raw).digest("hex")};
  }catch{return null;}
}
async function liveAutomaticAccess(cfg:Config){
  // Do not change the legacy read/download/refund configuration.
  if(cfg.mode!=="live"||!arrivalIntakeOpen(cfg.mode,cfg.origin)||
    process.env.ARRIVAL_LIVE_FLIGHT_SOURCE!=="flightbyte"||
    !/^[^\s]{16,256}$/.test(process.env.ARRIVAL_LIVE_FLIGHTBYTE_KEY??""))return null;
  const source=liveRegistry();if(!source)return null;
  const entries=source.registry.entries as {airport?:string;validFrom?:string;validUntil?:string}[];
  const tomorrow=new Date(Date.now()+8*3_600_000+86_400_000).toISOString().slice(0,10);
  const airportsByCity=[["PVG","SHA"],["PEK","PKX"],["CAN"],["CKG"],["TFU","CTU"]];
  if(!airportsByCity.every(group=>entries.some(x=>x&&group.includes(x.airport??"")&&
      typeof x.validFrom==="string"&&typeof x.validUntil==="string"&&x.validFrom<=tomorrow&&x.validUntil>=tomorrow)))
    return null;
  try{
    const ready=await transaction(cfg,c=>one<{offer_ready:boolean;quota_ready:boolean;worker_ready:boolean}>(c,
      "select * from arrival_orders.live_automatic_release_readiness($1)",[source.digest]));
    return ready?.offer_ready&&ready.worker_ready?{...source,quoteOpen:ready.quota_ready}:null;
  }catch{return null;}
}
async function automaticBuyerPost(req:Request,url:URL,cfg:Config,owner:string,access:NonNullable<Awaited<ReturnType<typeof liveAutomaticAccess>>>){
  const input=await body(req,2048);if(!input)return error(400);
  const dbAction=(run:(c:PoolClient)=>Promise<unknown>)=>transaction(cfg,run);
  if(url.search==="?action=checkout"){
    if(Object.keys(input).length!==2||!isId(input.id)||input.acceptedQuote!==true)return error(400);
    const {createLiveAutomaticCheckout,liveAutomaticCheckoutStore}=await import("./arrival-live-checkout.mjs");
    const result=await createLiveAutomaticCheckout({...liveAutomaticCheckoutStore(dbAction),cfg,owner,orderId:input.id,
      acceptedQuote:true,merchant:payload=>provider(cfg,"checkouts",payload)});
    if(result.state==="checkout")return json(result);
    return result.state==="pending_confirmation"?json({error:"We are checking this payment link. Do not try to pay again."},503):error(409);
  }
  if(url.search)return error(404);
  if(!access.quoteOpen)return error(503);
  const attempt=req.headers.get("idempotency-key");if(typeof attempt!=="string"||!isId(attempt))return error(400);
  const [{issueLiveArrivalQuote},{liveAutomaticQuoteStore},{liveArrivalFlightSource,liveFlightByteBudgetStore}]=await Promise.all([
    import("./arrival-live-quote-issuer.mjs"),import("./arrival-live-quote-store.mjs"),import("./arrival-live-flight-source.mjs"),
  ]);
  const quote=await issueLiveArrivalQuote(input,{owner,attempt,registry:access.registry,reserve:async()=>true,
    lookup:liveArrivalFlightSource({reserve:liveFlightByteBudgetStore(dbAction)}),save:liveAutomaticQuoteStore(dbAction)});
  if(quote.state==="quoted")return json(quote,201);
  if("reason" in quote&&quote.reason==="invalid_trip")return error(400);
  return json({error:"We could not verify this itinerary for a paid report. No payment was taken. Check the airline and hotel details or use the free arrival guide."},422);
}
async function signInTestBuyer(cfg:Config,req:Request){
  const input=await body(req,2048);
  if(typeof input?.password!=="string"||input.password.length<12||input.password.length>128) return error(401);
  const client=await createArrivalPreviewClient(true);
  if(!client) return error(404);
  const {data,error:authError}=await client.auth.signInWithPassword({email:ARRIVAL_PREVIEW_EMAIL,password:input.password});
  if(authError||data.user?.id!==cfg.testBuyer){
    if(data.session) await client.auth.signOut({scope:"local"});
    return error(401);
  }
  return json({signedIn:true});
}
function operator(req:Request,secret:string){
  const token=Buffer.from(req.headers.get("authorization")??"");
  const expected=Buffer.from("Bearer "+secret);
  return token.length===expected.length&&timingSafeEqual(token,expected);
}
async function provider(cfg:Config,path:string, payload?:object){
  const root=cfg.mode==="test"?"https://test-api.creem.io/v1/":"https://api.creem.io/v1/";
  const result=await fetch(root+path,{method:payload?"POST":"GET",headers:{"x-api-key":cfg.key,"content-type":"application/json"},
    body:payload?JSON.stringify(payload):undefined,cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!result.ok) throw new Error("Arrival provider request failed");
  return result.json();
}
function file(input:unknown,max:number){
  return typeof input==="string"&&input.length<=Math.ceil(max/3)*4&& input.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(input)?Buffer.from(input,"base64"):null;
}

export async function arrivalBuyer(req:Request){
  const cfg=config(); if(!cfg) return error(404);
  try {
    if(req.method==="POST"&&req.headers.get("origin")!==cfg.origin) return error(403);
    const url=new URL(req.url);
    if(new URL(req.url).origin!==cfg.origin||(cfg.mode==="test"&&!arrivalPreviewRequest(req,cfg.origin))) return error(404);
    if(req.method==="POST"&&url.searchParams.get("action")==="testSignIn")
      return cfg.mode==="test"?await signInTestBuyer(cfg,req):error(404);
    const livePost=req.method==="POST"&&!legacyNewOrdersOpen(cfg)?await liveAutomaticAccess(cfg):null;
    if(req.method==="POST"&&!legacyNewOrdersOpen(cfg)&&!livePost)return error(503);
    const owner=await buyer(cfg,true); if(!owner) return error(401);
    if(livePost)return await automaticBuyerPost(req,url,cfg,owner,livePost);
    if(req.method==="GET"){
      const id=url.searchParams.get("id");
      if(id===null&&!url.searchParams.has("file")) return json({orders:await transaction(cfg,async c=>(await c.query(sql.ownerList,[owner])).rows)});
      if(!isId(id)) return error(404);
      const artifact=url.searchParams.get("file");
      if(artifact!==null){
        if(artifact!=="pdf"&&artifact!=="png") return error(404);
        const result=await transaction(cfg,c=>one<{pdf:Buffer;png:Buffer}>(c,sql.report,[id,owner]));
        if(!result) return error(404);
        return new Response(new Uint8Array(result[artifact]),{headers:{...headers,"content-type":artifact==="pdf"?"application/pdf":"image/png",
          "content-disposition":'attachment; filename="'+(artifact==="pdf"?"GoEast-Arrival-Plan.pdf":"GoEast-Offline-Address.png")+'"'}});
      }
      const order=await transaction(cfg,c=>one(c,sql.owner,[id,owner]));
      if(!order)return error(404);
      const {product,verified,...visible}=order;
      const conf=verified?{hotel:verified.hotel,terminal:verified.terminal,localTime:verified.localTime}:null;
      const auto=order.can_checkout&&verified?.automaticDelivery?.version===1&&product!==cfg.product
        &&!!await liveAutomaticAccess(cfg);
      return json({order:{...visible,verified:conf,can_checkout:order.can_checkout&&(legacyNewOrdersOpen(cfg)||auto)}});
    }
    const input=await body(req); if(!input) return error(400);
    if(url.searchParams.get("action")==="checkout"){
      if(!isId(input.id)|| input.acceptedQuote!==true) return error(400);
      const row=await transaction(cfg,async c=>{
        const found=await one<Row>(c,sql.lock,[input.id]);
        if(!found||found.owner_id!==owner||found.state!=="quoted"||!found.quote_expires||+found.quote_expires<=Date.now()||found.product!==cfg.product) return null;
        if(found.checkout_id&&found.checkout_url) return found;
        return one<Row>(c,sql.startCheckout,[input.id,owner]);
      });
      if(!row) return error(409);
      if(row.checkout_id&&row.checkout_url) return json({url:row.checkout_url});
      // No automatic second Create Checkout after an ambiguous network result.
      const reply=await provider(cfg,"checkouts",{product_id:row.product,request_id:row.id,units:1,
        success_url:returnUrl(row,cfg),metadata:checkoutMetadata(row,cfg)});
      const bound=verifyCheckout(row,reply,cfg);
      if(!bound) return error(503);
      const saved=await transaction(cfg,c=>one(c,sql.bindCheckout,[row.id,bound.id,bound.url]));
      return saved?json({url:bound.url}):error(409);
    }
    const attempt=req.headers.get("idempotency-key");
    if(!isId(attempt)) return error(400);
    const candidate=randomUUID();
    const outcome=await transaction(cfg,async c=>{
      await c.query(sql.lockPayment,["arrival-owner:"+owner]);
      const previous=await one<{id:string;state:string;created_at:Date}>(c,sql.priorIntake,[owner,attempt]);
      const reference=previous?new Date(+previous.created_at+8*3600000).toISOString().slice(0,10):shanghaiDay();
      const trip=normalizeTrip(input,reference);
      if(!trip) return {status:previous?409:400};
      if(previous){
        const saved=await one<{id:string;state:string}>(c,sql.sameIntake,[owner,attempt,trip]);
        return saved?{status:200,saved}:{status:409};
      }
      if(trip.airport!=="PVG"&&!multiAirportIntake(cfg.mode))return {status:400};
      const cap=await one<{count:number}>(c,"SELECT count(*)::int AS count FROM arrival_orders.orders WHERE owner_id=$1 AND created_at>now()-interval '24 hours'",[owner]);
      if((cap?.count??5)>=5) return {status:429};
      const saved=await one<{id:string;state:string}>(c,sql.create,[candidate,owner,trip,cfg.product,PRICE_CENTS,TERMS,attempt]);
      if(!saved) throw new Error("Arrival intake not saved");
      await c.query(sql.enqueueNotice,[candidate,"quote"]);
      return {status:201,saved};
    });
    if(!outcome.saved) return error(outcome.status);
    if(outcome.saved.state==="submitted") await tryNotice(cfg,outcome.saved.id,"quote");
    return json(outcome.saved,outcome.status);
  } catch{console.warn("[arrival-orders] buyer operation failed");return error(503);}
}

async function liveReadiness(req:Request){
  const token=process.env.ARRIVAL_ORDERS_OPERATOR_TOKEN??"";
  if(new URL(req.url).origin!=="https://www.goeast.ai" || token.length<32 || !operator(req,token)) return error(404);
  // Only allowlisted diagnostic codes and booleans; never echo credentials or provider responses.
  const cfg=parseConfig();
  if(typeof cfg==="string") return json({ready:false,reason:cfg},503);
  if(cfg.mode!=="live") return error(404);
  const [database,creemProduct]=await Promise.all([
    transaction(cfg,c=>c.query(sql.queueHealth)).then(()=>true).catch(()=>false),
    provider(cfg,"products?product_id="+encodeURIComponent(cfg.product)).then(product=>
      product?.id===cfg.product&&isCreemMode(product.mode,cfg.mode)&&product.status==="active"&&
      product.billing_type==="onetime"&&product.price===PRICE_CENTS&&product.currency==="USD"
    ).catch(()=>false),
  ]);
  const ready=database&&creemProduct;
  return json({ready,database,creemProduct,notificationsConfigured:noticeConfig(cfg)!==null,
    intakeOpen:legacyNewOrdersOpen(cfg)},ready?200:503);
}

async function liveDeliveryWorker(cfg:Config){
  const {liveAutomaticDeliveryStore}=await import("./arrival-live-automatic-store.mjs");
  const store=liveAutomaticDeliveryStore((run:(c:PoolClient)=>Promise<unknown>)=>transaction(cfg,run),cfg.operatorId);
  const expired=await store.sweepExpired();
  const source=liveRegistry();
  if(!source)return {expired};
  const [{runLiveAutomaticDelivery},{renderLiveArrivalReport}]=await Promise.all([
    import("./arrival-live-automatic-worker.mjs"),import("./arrival-live-report-renderer.mjs"),
  ]);
  return {expired,digest:source.digest,run:()=>runLiveAutomaticDelivery({...store,registry:source.registry,previousRegistry:source.previousRegistry,render:renderLiveArrivalReport})};
}

async function commitArrivalPayment(cfg:Config,row:Row,checkout:unknown,tx:unknown,paymentScope:Config&{offer?:string},
  authorized:(c:PoolClient)=>Promise<boolean>,signedCallback:boolean){
  const txn=(tx as {id?:string}|null)?.id;
  if(!providerId(txn,"tran_"))throw Error("Missing payment");
  return transaction(cfg,async c=>{
    // Serialize settlement with the existing signed refund/dispute and publication paths.
    await c.query(sql.lockPayment,[txn]);
    const latest=await one<Row>(c,sql.lock,[row.id]);
    if(!latest||latest.state!=="quoted")return false;
    if(!await authorized(c))throw Error("Automatic payment route changed");
    const paid=verifyPaid(latest,checkout,tx,paymentScope);
    if(!paid){
      const ch=checkout as {status?:string}, t=tx as {status?:string};
      if(!signedCallback||ch.status!=="completed"||t.status==="pending")throw Error("Arrival payment not independently verified");
      await c.query(sql.hold,[row.id]);
      return false;
    }
    const blocked=await one(c,sql.getBlock,[txn]);
    const changed=await one(c,sql.markPaid,[row.id,paid.order,paid.transaction,paid.paidAt,paid.gross,blocked?"revoked":paid.late?"held":"paid"]);
    if(!changed||blocked||paid.late)return false;
    await c.query(sql.enqueueNotice,[row.id,"paid"]);
    return true;
  });
}

async function recoverAutomaticPayment(cfg:Config){
  const probe=await transaction(cfg,c=>one<{order_id:string;checkout_id:string}>(c,
    "select * from arrival_orders.claim_live_automatic_payment_probe()",[]));
  if(!probe||!isId(probe.order_id)||!providerId(probe.checkout_id,"ch_"))return false;
  const row=await transaction(cfg,c=>one<Row>(c,sql.byId,[probe.order_id]));
  if(!row||row.state!=="quoted"||row.checkout_id!==probe.checkout_id||row.product===cfg.product)return false;
  const checkout=await provider(cfg,"checkouts?checkout_id="+encodeURIComponent(probe.checkout_id));
  if(checkout?.status==="pending")return false;
  if(checkout?.status!=="completed"||checkout.id!==probe.checkout_id)return false;
  const txn=checkout.order?.transaction;
  if(!providerId(txn,"tran_"))throw Error("Missing checkout transaction");
  const tx=await provider(cfg,"transactions?transaction_id="+encodeURIComponent(txn));
  if(tx?.id===txn&&tx.status==="pending")return false;
  if(tx?.id!==txn)throw Error("Mismatched checkout transaction");
  return commitArrivalPayment(cfg,row,checkout,tx,{...cfg,product:row.product,offer:LIVE_AUTOMATIC_OFFER},async c=>
    (await one<{allowed:boolean}>(c,"select arrival_orders.live_automatic_payment_allowed($1,$2) as allowed",[row.id,row.product]))?.allowed===true,false);
}

// Valid scheduler credentials do not authorize checkout, product changes, or refunds.
export async function arrivalFulfillmentTick(req:Request){
  const url=new URL(req.url), secret=process.env.CRON_SECRET??"";
  const deploymentHost=process.env.VERCEL_URL??"";
  // Native Vercel Cron targets this deployment URL, not necessarily the public alias.
  const deploymentOrigin=process.env.VERCEL_ENV==="production"&&/^[a-z0-9-]+\.vercel\.app$/.test(deploymentHost)
    ?"https://"+deploymentHost:null;
  if(req.method!=="GET"||(url.origin!=="https://www.goeast.ai"&&url.origin!==deploymentOrigin)||
    url.pathname!=="/api/internal/arrival-fulfillment"||url.search||secret.length<32||!operator(req,secret))return error(404);
  const cfg=config();
  if(cfg?.mode!=="live")return error(404);
  try{
    const worker=await liveDeliveryWorker(cfg);
    let ready=0,held=0,workerFailed=false,paymentRecovered=0;
    try{if(await recoverAutomaticPayment(cfg))paymentRecovered++;}catch{workerFailed=true;}
    if(worker.run)for(let i=0;i<3;i++){
      try{
        const state=await worker.run();
        if(state==="idle")break;
        if(state==="ready")ready++;
        if(state==="held")held++;
      }catch{workerFailed=true;}
    }
    // Legacy/manual notices keep their old path. An expired registry does not suppress these notices.
    const {pending,heldPayments}=await transaction(cfg,async c=>({
      pending:(await c.query<{order_id:string}>(sql.listReadyNotices)).rows,
      heldPayments:(await c.query<{order_id:string}>(sql.listHeldPaymentNotices)).rows,
    }));
    let notificationsAccepted=0, heldPaymentNotificationsAccepted=0;
    for(const row of heldPayments)if(await tryNotice(cfg,row.order_id,"paid_held"))heldPaymentNotificationsAccepted++;
    for(const row of pending)if(await tryNotice(cfg,row.order_id,"buyer_ready"))notificationsAccepted++;
    const ok=worker.run&&!workerFailed&&notificationsAccepted===pending.length&&heldPaymentNotificationsAccepted===heldPayments.length&&!!noticeConfig(cfg);
    if(ok&&worker.digest)
      await transaction(cfg,c=>c.query("select arrival_orders.observe_live_automatic_worker($1)",[worker.digest]));
    // An installed scheduler can be verified before a real offer is approved.
    // Standby must not count as a sale-ready worker or hide active-offer failures.
    let standby=false;
    if(!worker.run&&!workerFailed&&pending.length===0&&heldPayments.length===0){
      const gate=await transaction(cfg,c=>one<{offer_ready:boolean}>(c,"select offer_ready from arrival_orders.live_automatic_release_readiness()",[]));
      standby=gate?.offer_ready===false;
      if(standby)console.info("[arrival-orders] fulfillment tick: review standby");
    }
    return json({ready,held,paymentRecovered,expired:worker.expired,notificationsAttempted:pending.length,notificationsAccepted,
      heldPaymentNotificationsAttempted:heldPayments.length,heldPaymentNotificationsAccepted,
      healthy:!!ok,standby},ok||standby?200:503);
  }catch{
    console.warn("[arrival-orders] fulfillment scheduler unavailable");
    return error(503);
  }
}

export async function arrivalOperator(req:Request){
  const url=new URL(req.url);
  if(req.method==="GET" && url.searchParams.get("view")==="readiness" && !url.searchParams.has("id")) return liveReadiness(req);
  const cfg=config();if(!cfg) return error(404);
  if(url.origin!==cfg.origin||!operator(req,cfg.operatorToken)) return error(404);
  try {
    const params=new URL(req.url).searchParams, id=params.get("id");
    if(req.method==="GET"&&id===null&&params.get("view")==="health"){
      const health=await transaction(cfg,c=>one(c,sql.queueHealth,[]));
      return json({mode:cfg.mode,intakeOpen:legacyNewOrdersOpen(cfg),...health});
    }
    if(req.method==="GET"&&id===null) return json({orders:await transaction(cfg,async c=>(await c.query(sql.queue)).rows)});
    if(req.method==="POST"&&id===null){
      const input=await body(req);
      if(input?.action==="runAutomaticDelivery"){
        if(cfg.mode!=="live"||Object.keys(input).length!==1)return error(404);
        const worker=await liveDeliveryWorker(cfg);
        if(!worker.run)return json({state:"registry_unavailable",expired:worker.expired},503);
        const result=await worker.run();
        return json({state:result,...(worker.expired?{expired:worker.expired}:{})});
      }
      if(input?.action==="probeNotice"){
        const delivery=noticeConfig(cfg);
        const probeMs=Date.parse(process.env.ARRIVAL_ORDERS_LIVE_NOTICE_PROBE_UNTIL??"")-Date.now();
        if(Object.keys(input).length!==1||cfg.mode!=="live"||!delivery||
          !(probeMs>0&&probeMs<=30*60_000)||arrivalIntakeOpen(cfg.mode,cfg.origin)) return error(404);
        const receipt=await sendNotice(delivery,delivery.prefix+" Internal notification check",
          "GoEast production email verification only. No order, payment, or customer data.",
          "arrival-orders-live-smoke-"+shanghaiDay());
        return receipt?json({accepted:true}):error(503);
      }
      if(input?.action!=="retryNotices" || !noticeConfig(cfg)) return error(404);
      const pending=await transaction(cfg,async c=>(await c.query<{order_id:string;stage:NoticeStage}>(sql.listNotices)).rows);
      let accepted=0;
      for(const item of pending){if(await tryNotice(cfg,item.order_id,item.stage)) accepted++;}
      return json({attempted:pending.length,accepted});
    }
    if(typeof id!=="string"||!isId(id)) return error(400);
    if(req.method==="GET"){
      const row=await transaction(cfg,c=>one<Row>(c,sql.byId,[id]));
      return row?json({id,row:{version:row.version,state:row.state,trip:row.trip,verified:row.verified,
        dueAt:row.due_at,quoteExpires:row.quote_expires,paidAt:row.paid_at,packetTrip:row.verified?reportTrip(row):null}}):error(404);
    }
    const input=await body(req,bodyMax);if(!input) return error(400);
    const result=await transaction(cfg,async c=>{
      const row=await one<Row>(c,sql.lock,[id]); if(!row) return error(404);
      if(input.action==="quote"){
        if(!legacyNewOrdersOpen(cfg)) return error(503);
        if(row.state!=="submitted") return error(409);
        const quote=validateQuote(row,input,new Date());
        if(!quote) return error(400);
        const saved=await one(c,sql.quote,[id,{airport:quote.airport,terminal:quote.terminal,localTime:quote.localTime,hotel:quote.hotel},quote.quoteExpires,quote.dueAt]);
        if(!saved) return error(409);
        const suppressed=cfg.mode==="live" && row.trip.flight==="ZZ0001" && row.trip.hotel==="GOEAST INTERNAL QA - NOT A CUSTOMER";
        if(!suppressed) await c.query(sql.enqueueNotice,[id,"buyer_quote"]);
        return json({state:"quoted",buyerNotice:suppressed?"suppressed":"pending"});
      }
      if(input.action!=="approve"|| (row.state!=="paid"&&row.state!=="ready")) return error(409);
      const pdf=file(input.pdf,2_000_000),png=file(input.png,750_000);
      if(input.manifest?.purpose!==(cfg.mode==="test"?"qa":"reviewed")) return error(400);
      const hash=verifyPacket(row,input.manifest,pdf,png);
      if(!hash) return error(400);
      if(row.state==="ready"){
        const existing=await one<{manifest:{sha256:{pdf:string;png:string}}}>(c,sql.getManifest,[id,row.version]);
        return existing?.manifest.sha256.pdf===hash.pdf&&existing.manifest.sha256.png===hash.png?json({state:"ready",id,version:row.version}):error(409);
      }
      const evidence=cfg.mode==="live" ? verifyFreshEvidence(input.manifest.evidence,new Date(),row.paid_at) : null;
      if(cfg.mode==="live"&&!evidence) return json({error:"Recheck flight, hotel and transport before approving this report."},409);
      const manifest={orderId:id,version:row.version,trip:reportTrip(row),template:packetTemplate(row),sha256:hash,...(evidence?{evidence}:{})};
      if(!await one(c,sql.addReport,[id,row.version,manifest,pdf,png,cfg.operatorId]) || !await one(c,sql.publishReport,[id]))
        throw new Error("Arrival approval transition failed");
      return json({state:"ready",id,version:row.version});
    });
    if(input.action==="quote"&&result.ok){
      const quoted=await result.json();
      if(quoted.buyerNotice==="pending"&&await tryNotice(cfg,id,"buyer_quote"))
        quoted.buyerNotice="provider_accepted";
      return json(quoted);
    }
    return result;
  } catch{console.warn("[arrival-orders] operator operation failed");return error(503);}
}

export async function arrivalWebhook(req:Request){
  const cfg=config();if(!cfg)return error(404);
  try {
    const raw=await bounded(req,128_000); if(!raw) return error(413);
    const event=signedEvent(raw,req.headers.get("creem-signature"),cfg.secret); if(!event) return error(401);
    const object=event.object;
    if(event.eventType==="refund.created"||event.eventType==="dispute.created"){
      const tx=object?.transaction;
      // Conservative: a verified refund/dispute event holds an exact payment even if only partial.
      if(!providerId(tx?.id,"tran_")||(tx.mode!=null&&!isCreemMode(tx.mode,cfg.mode))||(object.mode!=null&&!isCreemMode(object.mode,cfg.mode))) return json({ignored:true});
      await transaction(cfg,async c=>{
        await c.query(sql.lockPayment,[tx.id]);
        await c.query(sql.block,[tx.id,event.id,event.eventType]);
        await c.query(sql.revoke,[tx.id]);
      });
      return json({received:true});
    }
    if(event.eventType!=="checkout.completed"||!isId(object?.metadata?.order_id)||
      !isCreemMode(object.mode,cfg.mode)||!providerId(object.id,"ch_"))return json({ignored:true});
    const product=typeof object.product==="string"?object.product:object.product?.id;
    const isAutomatic=cfg.mode==="live"&&product!==cfg.product&&providerId(product,"prod_")&&
      object.metadata.offer_id===LIVE_AUTOMATIC_OFFER;
    if(!isAutomatic&&(product!==cfg.product||object.metadata.offer_id!==OFFER))return json({ignored:true});
    const row=await transaction(cfg,c=>one<Row>(c,sql.byId,[object.metadata.order_id]));
    if(!row||row.state==="submitted"||row.product!==product||String(row.version)!==object.metadata.trip_version||
      object.metadata.arrival_environment!==cfg.mode)return json({ignored:true});
    const paymentScope=isAutomatic?{...cfg,product,offer:LIVE_AUTOMATIC_OFFER}:cfg;
    const autoAuthorized=async(c:PoolClient)=>{
      if(!isAutomatic)return true;
      return (await one<{allowed:boolean}>(c,
        "select arrival_orders.live_automatic_payment_allowed($1,$2) as allowed",[row.id,product]))?.allowed===true;
    };
    if(!row.checkout_id) return error(503);
    if(row.checkout_id!==object.id) return json({ignored:true});
    if(row.state!=="quoted"){
      if(row.state==="paid") await tryNotice(cfg,row.id,"paid");
      return json({received:true});
    }
    if(isAutomatic&&!await transaction(cfg,autoAuthorized))return json({ignored:true});
    const checkout=await provider(cfg,"checkouts?checkout_id="+encodeURIComponent(row.checkout_id));
    const txn=checkout?.order?.transaction;
    if(!providerId(txn,"tran_")||txn!==object.order?.transaction||checkout.order.id!==object.order?.id) return error(503);
    const tx=await provider(cfg,"transactions?transaction_id="+encodeURIComponent(txn));
    if(tx?.id!==txn)return error(503);
    const shouldNotify=await commitArrivalPayment(cfg,row,checkout,tx,paymentScope,autoAuthorized,true);
    if(shouldNotify) await tryNotice(cfg,row.id,"paid");
    return json({received:true});
  } catch{console.warn("[arrival-orders] webhook operation failed");return error(503);}
}
