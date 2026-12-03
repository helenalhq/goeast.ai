import {readPreviewQuoteReceipt} from "./arrival-quote-receipt.mjs";
import {arrivalPreviewDraftEnabled,runPreviewDraftAction} from "./arrival-quote-preview-http.mjs";
import {allowArrivalPreflight,checkArrivalPreviewTrip} from "./arrival-live-eligibility-preview.mjs";
import { isDaxingTestTrip, isSyntheticArrivalTestTrip } from "./arrival-auto-test-fixture.mjs";
import { applyArrivalPayment } from "./arrival-auto-payment-commit.mjs";
import { fetchBoundPreviewPayment } from "./arrival-auto-payment-reconciliation.mjs";
import { verifiedPreviewRefund } from "./arrival-auto-refund-recovery.mjs";
import { armArrivalTestSettlement, PREVIEW_CREEM_TEST_SKU } from "./arrival-auto-payment-bridge.mjs";
import { ArrivalDelivery } from "./arrival-auto-delivery.mjs";
import { allowAutomaticPreview, arrivalIntakeLimit, automaticPreviewRead, automaticPreviewStatus, previewConfirmationStatus } from "./arrival-auto-preview-http.mjs";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { checkServerIdentity } from "node:tls";
import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { SUPABASE_PROD_ROOT_2021_CA } from "./decision-supabase-ca";
import { createClient } from "./supabase/server";
import { ARRIVAL_PREVIEW_EMAIL, arrivalPreviewAuthOptions, arrivalPreviewRequest, createArrivalPreviewClient } from "./arrival-preview-auth";
import { checkoutMetadata, isCreemMode, isId, normalizeTrip, OFFER, PRICE_CENTS, providerId, packetTemplate, reportTrip, returnUrl, shanghaiDay, signedEvent, validateQuote, verifyCheckout, verifyFreshEvidence, verifyPacket } from "./arrival-order-binding.mjs";
import { sql } from "./arrival-order-sql.mjs";
import { bindPreviewEvidence, checkPreviewEvidenceSettlement, currentPreviewEvidenceQuote, hasBoundPreviewOrderEvidence } from "./arrival-preview-evidence-packet.mjs";
import { checkPreviewOrderEvidence, previewRealCheckoutBlocked, previewRealOrder } from "./arrival-preview-order-evidence.mjs";
import airports from "./arrival-airports.json";
import { ARRIVAL_LIVE_PRODUCT, arrivalIntakeOpen, arrivalNoticeSettings } from "./arrival-live-release";

type Phase = "test" | "live";
type Config = {mode:Phase;origin:string;product:string;key:string;secret:string;dsn:URL; operatorId:string; operatorToken:string; testBuyer:string};
type Trip = {date:string;flight:string;hotel:string;airport:keyof typeof airports;preferences:string[]};
type Verified = {hotel:string;terminal:string;localTime:string;arrivalEvidence?:unknown};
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
export function arrivalFiveCityVisible(){
  const cfg=config();
  return !!cfg&&multiAirportIntake(cfg.mode)&&arrivalIntakeOpen(cfg.mode,cfg.origin);
}
export function arrivalLiveIntakeVisible(){
  const cfg=config();
  return cfg?.mode==="live"&&arrivalIntakeOpen(cfg.mode,cfg.origin);
}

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

type NoticeStage="quote"|"paid"|"buyer_quote";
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
    if(stage==="buyer_quote"&&!arrivalIntakeOpen(cfg.mode,cfg.origin)) return false;
    const claim=await transaction(cfg,async c=>{
      const row=await one<{attempts:number}>(c,sql.claimNotice,[id,stage]);
      if(!row) return null;
      const recipient=stage==="buyer_quote"&&cfg.mode==="live"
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
  return {test:cfg.mode==="test",intakeOpen:arrivalIntakeOpen(cfg.mode,cfg.origin),buyer:await buyer(cfg),fiveCity:multiAirportIntake(cfg.mode),
    preflight:cfg.mode==="test"&&allowArrivalPreflight(process.env),
    draftPreview:cfg.mode==="test"&&arrivalPreviewDraftEnabled(process.env)};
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

async function publishArrivalReport(c:PoolClient,cfg:Config,row:Row,input:{pdf?:unknown;png?:unknown;manifest?:{purpose?:string;evidence?:unknown}}){
  const id=row.id;
  if(row.state!=="paid"&&row.state!=="ready") return error(409);
  const pdf=file(input.pdf,2_000_000),png=file(input.png,750_000);
  if(input.manifest?.purpose!==(cfg.mode==="test"?"qa":"reviewed")) return error(400);
  const hash=verifyPacket(row,input.manifest,pdf,png);
  if(!hash) return error(400);
  if(row.state==="ready"){
    const existing=await one<{manifest:{sha256:{pdf:string;png:string}}}>(c,sql.getManifest,[id,row.version]);
    return existing?.manifest.sha256.pdf===hash.pdf&&existing.manifest.sha256.png===hash.png?json({state:"ready",id,version:row.version}):error(409);
  }
  const evidence=cfg.mode==="live" ? verifyFreshEvidence(input.manifest?.evidence,new Date(),row.paid_at) : null;
  if(cfg.mode==="live"&&!evidence) return json({error:"Recheck flight, hotel and transport before approving this report."},409);
  const manifest={orderId:id,version:row.version,trip:reportTrip(row),template:packetTemplate(row),sha256:hash,...(evidence?{evidence}:{})};
  if(!await one(c,sql.addReport,[id,row.version,manifest,pdf,png,cfg.operatorId]) || !await one(c,sql.publishReport,[id]))
    throw new Error("Arrival approval transition failed");
  return json({state:"ready",id,version:row.version});
}

// Dedicated synthetic QA lane. No operator permissions or payment state changes.
function previewFixture(cfg:Config,owner:string,row:Pick<Row,"trip">){
  return cfg.mode==="test" && cfg.origin==="https://preview.goeast.ai"
    && owner===cfg.testBuyer
    && ((row.trip.flight==="ZZ0001" && row.trip.hotel==="GOEAST INTERNAL QA - NOT A CUSTOMER") || isDaxingTestTrip(row.trip));
}

async function daxingTestSettlementInstalled(c:PoolClient,cfg:Config){
  if(cfg.product!==PREVIEW_CREEM_TEST_SKU||process.env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes"||!allowAutomaticPreview(process.env))return false;
  const row=await one<{present:boolean}>(c,"select to_regprocedure('arrival_auto_preview.is_synthetic_arrival_test_trip(jsonb,text)') is not null as present",[]);
  return row?.present===true;
}

async function evidenceSettlementInstalled(c:PoolClient,trip:Row["trip"],verified:Row["verified"]){
  const airport=trip.airport;
  if(airport!=="PVG"&&airport!=="PEK"&&airport!=="CAN"&&airport!=="CKG"&&airport!=="TFU")return false;
  const row=await one<{present:boolean}>(c,airport!=="PVG"
    ?"select to_regprocedure('arrival_auto_preview.enqueue_evidence_settlement(uuid,text)') is not null and to_regprocedure('arrival_auto_preview.evidence_route_supported(jsonb,jsonb)') is not null as present"
    :"select to_regprocedure('arrival_auto_preview.enqueue_evidence_settlement(uuid,text)') is not null as present",[]);
  if(row?.present!==true)return false;
  if(airport==="PVG")return true;
  const result=await one<{supported:boolean}>(c,"select arrival_auto_preview.evidence_route_supported($1::jsonb,$2::jsonb) as supported",[trip,verified]);
  return result?.supported===true;
}

async function ownerAutomaticStore(c:PoolClient,userId:string){
  await c.query("select pg_catalog.set_config('arrival_auto_preview.owner', $1, true)",[userId]);
  return new ArrivalDelivery(c,"preview");
}

export async function arrivalFlightBytePreview(req:Request){
  if(!allowAutomaticPreview(process.env)||process.env.ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE!=="yes")return error(404);
  const cfg=config();
  if(!cfg||cfg.mode!=="test"||!arrivalPreviewRequest(req,cfg.origin))return error(404);
  try{
    const deps={env:process.env,buyer:()=>buyer(cfg),allowedBuyer:cfg.testBuyer,
      lookup:async (q:{flight:string;airport:string;arrivalDate:string})=>(await import("./arrival-auto-vercel-worker")).probeVercelFlightByte(cfg.origin,q)};
    if(new URL(req.url).searchParams.has("eligibilityCase")){
      const {arrivalEligibilityPreview}=await import("./arrival-live-eligibility-preview.mjs");
      return await arrivalEligibilityPreview(req,deps);
    }
    const {flightBytePreviewProbe}=await import("./arrival-flightbyte-preview-http.mjs");
    return await flightBytePreviewProbe(req,deps);
  }catch{return error(503);}
}

export async function arrivalAutomaticPreview(req:Request){
  if(!allowAutomaticPreview(process.env)) return error(404);
  const cfg=config();
  if(!cfg||cfg.mode!=="test"||!arrivalPreviewRequest(req,cfg.origin)) return error(404);
  try{
    const owner=await buyer(cfg);
    const requestUrl=new URL(req.url);
    if(req.method==="GET"&&requestUrl.search==="?eligibilityQA=1"){
      const {arrivalEligibilityPreview}=await import("./arrival-live-eligibility-preview.mjs");
      return await arrivalEligibilityPreview(req,{env:process.env,buyer:async()=>owner,allowedBuyer:cfg.testBuyer});
    }
    if(req.method==="GET"&&requestUrl.search==="?flightbyteQA=1"){
      const {flightBytePreviewConsole}=await import("./arrival-flightbyte-preview-http.mjs");
      return await flightBytePreviewConsole(req,{env:process.env,buyer:async()=>owner,allowedBuyer:cfg.testBuyer});
    }
    if(req.method==="GET"&&requestUrl.search==="?probe=1"){
      if(!owner)return error(401);
      if(owner!==cfg.testBuyer||process.env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes")return error(404);
      const {probeVercelArrivalQA}=await import("./arrival-auto-vercel-worker");
      return await probeVercelArrivalQA(cfg.origin)?json({ready:true}):error(503);
    }
    const reader=<T>(userId:string,run:(store:ArrivalDelivery)=>Promise<T>)=>
      transaction(cfg,async c=>run(await ownerAutomaticStore(c,userId)));
    return await automaticPreviewRead(req,{origin:cfg.origin,owner,store:{
      status:(id,uid)=>transaction(cfg,async c=>automaticPreviewStatus(c,await ownerAutomaticStore(c,uid),id,uid,
        process.env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT==="yes")),
      download:(id,uid,type)=>reader(uid,store=>store.download(id,uid,type)),
    }});
  }catch{return error(503);}
}

export async function arrivalBuyer(req:Request){
  const cfg=config(); if(!cfg) return error(404);
  try {
    if(req.method==="POST"&&req.headers.get("origin")!==cfg.origin) return error(403);
    const url=new URL(req.url);
    if(new URL(req.url).origin!==cfg.origin||(cfg.mode==="test"&&!arrivalPreviewRequest(req,cfg.origin))) return error(404);
    if(req.method==="POST"&&url.searchParams.get("action")==="testSignIn")
      return cfg.mode==="test"?await signInTestBuyer(cfg,req):error(404);
    const owner=await buyer(cfg,true); if(!owner) return error(401);
    if(req.method==="GET"){
      const id=url.searchParams.get("id");
      if(url.searchParams.get("view")==="test-quote-receipt"){
        if(cfg.mode!=="test")return error(404);
        const result=await readPreviewQuoteReceipt(url.searchParams,{scope:{env:process.env,origin:cfg.origin,buyer:owner,testBuyer:cfg.testBuyer},
          read:(uid:string,quote:string|null)=>transaction(cfg,async c=>{
            await c.query("select pg_catalog.set_config('arrival_auto_preview.owner',$1,true)",[owner]);
            return one<{quote_id:string;claimed_at:Date;expires_at:Date;evidence:object}>(c,
              "select * from arrival_auto_preview.read_draft_quote_receipt($1,$2)",[uid,quote]);
          })});
        if("receipt" in result&&result.receipt)return json({receipt:result.receipt});
        if(!("artifact" in result)||!result.artifact)return error(result.status);
        const {bytes,file}=result.artifact;
        return new Response(new Uint8Array(bytes),{headers:{...headers,
          "content-type":file==="pdf"?"application/pdf":"image/png",
          "content-disposition":'attachment; filename="GoEast-Preview-Test-'+(file==="pdf"?'Report.pdf':'Address.png')+'"'}});
      }
      if(url.searchParams.get("view")==="settlement-check"){
        if(cfg.mode!=="test"||cfg.product!==PREVIEW_CREEM_TEST_SKU||owner!==cfg.testBuyer||
           !allowAutomaticPreview(process.env)||!isId(id)||url.searchParams.has("file")) return error(404);
        const row=await transaction(cfg,c=>one<Row>(c,sql.byId,[id]));
        if(!row||row.owner_id!==owner||row.state!=="quoted"||row.product!==cfg.product||!hasBoundPreviewOrderEvidence(row)) return error(404);
        const found=await fetchBoundPreviewPayment(row,cfg,(path:string)=>provider(cfg,path));
        const checkout=found.checkout, tx=found.tx, order=checkout?.order;
        if(found.kind!=="candidate"||!order||!tx) return json({stage:found.kind});
        const currency=(value:unknown)=>typeof value==="string"&&/^[A-Z]{3}$/.test(value)?value:null;
        const cents=(value:unknown)=>Number.isSafeInteger(value)&&Number(value)>=0?Number(value):null;
        const productRef=(v:any)=>typeof v==="string"?v:v?.id;
        return json({stage:"provider-confirmed-checkout",baseOrderMatches:order.currency===row.currency&&order.amount===row.subtotal,
          orderCurrency:currency(order.currency),orderAmount:cents(order.amount),orderAmountPaid:cents(order.amount_paid),
          orderFxCurrency:currency(order.fx_currency),orderFxAmount:cents(order.fx_amount),
          transactionLinked:tx.id===order.transaction&&productRef(tx.order)===order.id,
          transactionProductMatches:tx.product==null||productRef(tx.product)===row.product,
          transactionPaid:tx.status==="paid"&&tx.type==="payment"&&isCreemMode(tx.mode,"test"),
          transactionCurrency:currency(tx.currency),transactionSubtotal:cents(tx.amount),
          transactionPaidAmount:cents(tx.amount_paid),transactionTax:cents(tx.tax_amount),
          transactionDiscount:cents(tx.discount_amount),transactionRefunded:cents(tx.refunded_amount),
          classified:!!checkPreviewEvidenceSettlement(row,checkout,tx,cfg,process.env)});
      }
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
      const order=await transaction(cfg,async c=>{
        const found=await one<Row>(c,sql.owner,[id,owner]);
        if(!found)return null;
        const fixture=previewFixture(cfg,owner,found);
        const awaiting=found.state==="quoted"&&allowAutomaticPreview(process.env)&&process.env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT==="yes"
          ?await previewConfirmationStatus(c,id,owner):null;
        const automatic=((fixture&&isSyntheticArrivalTestTrip(found.trip,found.verified?.terminal))||hasBoundPreviewOrderEvidence(found))&&found.state==="paid"&&process.env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT==="yes"&&allowAutomaticPreview(process.env)
          ?await (await ownerAutomaticStore(c,owner)).status(id,owner):null;
        const progress=automatic??awaiting;
        const policy={test:cfg.mode==="test",origin:cfg.origin,fixture};
        const daxingBlocked=fixture&&isDaxingTestTrip(found.trip)&&!await daxingTestSettlementInstalled(c,cfg);
        const block=daxingBlocked||(previewRealCheckoutBlocked(policy)&&(!currentPreviewEvidenceQuote(found,cfg,process.env)||!await evidenceSettlementInstalled(c,found.trip,found.verified)));
        const visibleVerified=found.verified?{hotel:found.verified.hotel,terminal:found.verified.terminal,localTime:found.verified.localTime}:null;
        const {owner_id: _owner,product: _product,...visible}=found;
        return {...visible,verified:visibleVerified,can_checkout:found.can_checkout&&!block&&!(cfg.mode==="test"&&allowArrivalPreflight(process.env))&&arrivalIntakeOpen(cfg.mode,cfg.origin),
          ...(block||(cfg.mode==="test"&&allowArrivalPreflight(process.env))?{checkout_paused:true}:{}),
          ...(!allowArrivalPreflight(process.env)&&previewRealOrder(policy,process.env)&&["submitted","quoted"].includes(found.state)?{qa_evidence_available:true}:{}),
          ...(fixture&&!allowArrivalPreflight(process.env)?{qa_quote_available:found.state==="submitted",qa_report_available:found.state==="paid"&&!automatic&&!isDaxingTestTrip(found.trip)}:{}),
          ...(progress?{qa_automatic_status:progress.state}:{})};
      });
      return order?json({order}):error(404);
    }
    const action=url.searchParams.get("action");
    const preflight=cfg.mode==="test"&&allowArrivalPreflight(process.env);
    if(action==="preflight"){
      if(!preflight||owner!==cfg.testBuyer||url.searchParams.size!==1)return error(404);
      const input=await body(req,2048); if(!input)return error(400);
      return json(await checkArrivalPreviewTrip(input,{lookup:async (q:{flight:string;airport:string;arrivalDate:string})=>
        (await import("./arrival-auto-vercel-worker")).probeVercelFlightByte(cfg.origin,q)}));
    }
    if(action==="draftQuote"||action==="claimDraftQuote"){
      if(!preflight||owner!==cfg.testBuyer||url.searchParams.size!==1)return error(404);
      const input=await body(req); if(!input)return error(400);
      const result=await runPreviewDraftAction(action,input,{scope:{env:process.env,origin:cfg.origin,buyer:owner,testBuyer:cfg.testBuyer},
        lookup:async (q:{flight:string;airport:string;arrivalDate:string})=>
          (await import("./arrival-auto-vercel-worker")).probeVercelFlightByte(cfg.origin,q),
        claim:async (record:{quoteId:string;buyerId:string;expiresAt:string;evidence:object})=>transaction(cfg,async c=>{
          if(record.buyerId!==owner)return false;
          await c.query("select pg_catalog.set_config('arrival_auto_preview.owner', $1, true)",[owner]);
          const claimed=await one<{accepted:boolean}>(c,"select arrival_auto_preview.claim_draft_quote($1,$2,$3,$4) as accepted",
            [record.quoteId,owner,record.expiresAt,record.evidence]);
          return claimed?.accepted===true;
        })});
      return result.body?json(result.body,result.status):error(result.status);
    }
    if(preflight)return error(503);
    if(!arrivalIntakeOpen(cfg.mode,cfg.origin)) return error(503);
    if(action==="previewFixtureReport"){
      if(cfg.mode!=="test"||cfg.origin!=="https://preview.goeast.ai")return error(404);
      const input=await body(req,bodyMax);
      if(!input||!isId(input.id))return error(400);
      return await transaction(cfg,async c=>{
        const row=await one<Row>(c,sql.lock,[input.id]);
        if(!row||row.owner_id!==owner||row.product!==cfg.product||!previewFixture(cfg,owner,row))return error(404);
        if(isDaxingTestTrip(row.trip)||!row.paid_at||!row.transaction_id||await one(c,sql.getBlock,[row.transaction_id]))return error(409);
        if(row.trip.airport==="PVG"&&process.env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT==="yes"&&allowAutomaticPreview(process.env)&&
          await (await ownerAutomaticStore(c,owner)).status(row.id,owner))return error(409);
        return publishArrivalReport(c,cfg,row,input);
      });
    }
    const input=await body(req); if(!input) return error(400);
    if(action==="previewTripEvidence"){
      if(!isId(input.id)||Object.keys(input).length!==1||!allowAutomaticPreview(process.env)||
         cfg.mode!=="test"||owner!==cfg.testBuyer) return error(404);
      const row=await transaction(cfg,c=>one<Row>(c,sql.owner,[input.id,owner]));
      if(!row||!["submitted","quoted"].includes(row.state)||!previewRealOrder(
        {test:true,origin:cfg.origin,fixture:previewFixture(cfg,owner,row)},process.env))return error(404);
      const {probeVercelFlightByte}=await import("./arrival-auto-vercel-worker");
      const outcome=await checkPreviewOrderEvidence(row.trip,{lookup:q=>probeVercelFlightByte(cfg.origin,q)});
      if(row.state==="submitted"&&process.env.ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT==="yes"){
        const quote=bindPreviewEvidence(row,outcome,cfg,process.env);
        if(quote){
          const saved=await transaction(cfg,async c=>{
            if(!await evidenceSettlementInstalled(c,row.trip,quote.verified))return null;
            const locked=await one<Row>(c,sql.lock,[row.id]);
            if(!locked||locked.owner_id!==owner||locked.state!=="submitted"||locked.version!==row.version||
              locked.product!==cfg.product||JSON.stringify(locked.trip)!==JSON.stringify(row.trip))return null;
            return one(c,sql.quote,[row.id,quote.verified,quote.quoteExpires,quote.dueAt]);
          });
          if(saved)return json({...outcome,checkoutAllowed:true});
        }
      }
      return json(outcome);
    }
    if(action==="previewFixtureQuote"){
      if(cfg.mode!=="test"||cfg.origin!=="https://preview.goeast.ai"||Object.keys(input).length!==1||!isId(input.id))return error(404);
      const result=await transaction(cfg,async c=>{
        const row=await one<Row>(c,sql.lock,[input.id]);
        if(!row||row.owner_id!==owner||row.product!==cfg.product||!previewFixture(cfg,owner,row))return error(404);
        if(row.state!=="submitted")return error(409);
        const place=airports[row.trip.airport], now=Date.now();
        if(!place)return error(400);
        const quote=validateQuote(row,{airport:row.trip.airport,hotel:row.trip.hotel,terminal:place.terminals[0],
          localTime:"17:05",quoteExpires:now+30*60_000,dueAt:now+2*3600_000},now);
        if(!quote)return error(400);
        const saved=await one(c,sql.quote,[row.id,{airport:quote.airport,terminal:quote.terminal,localTime:quote.localTime,hotel:quote.hotel},
          quote.quoteExpires,quote.dueAt]);
        if(!saved) return error(409);
        await c.query(sql.enqueueNotice,[row.id,"buyer_quote"]);
        return json({state:"quoted",id:row.id});
      });
      if(result.ok) await tryNotice(cfg,input.id,"buyer_quote");
      return result;
    }
    if(url.searchParams.get("action")==="checkout"){
      if(!isId(input.id)|| input.acceptedQuote!==true) return error(400);
      const row=await transaction(cfg,async c=>{
        const found=await one<Row>(c,sql.lock,[input.id]);
        if(!found||found.owner_id!==owner||found.state!=="quoted"||!found.quote_expires||+found.quote_expires<=Date.now()||found.product!==cfg.product) return null;
        if(previewFixture(cfg,owner,found)&&isDaxingTestTrip(found.trip)&&
          (!isSyntheticArrivalTestTrip(found.trip,found.verified?.terminal)||!await daxingTestSettlementInstalled(c,cfg)))return null;
        if(previewRealCheckoutBlocked({test:cfg.mode==="test",origin:cfg.origin,fixture:previewFixture(cfg,owner,found)})&&
          (!currentPreviewEvidenceQuote(found,cfg,process.env)||!await evidenceSettlementInstalled(c,found.trip,found.verified)))return null;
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
      const saved=await transaction(cfg,async c=>{
        if(row.verified?.arrivalEvidence&&!await armArrivalTestSettlement(c,cfg))throw Error("Preview evidence binding not enabled");
        if(previewFixture(cfg,owner,row)){
          const armed=await armArrivalTestSettlement(c,cfg);
          if(isDaxingTestTrip(row.trip)&&!armed)throw Error("Daxing Test settlement is not enabled");
        }
        return one(c,sql.bindCheckout,[row.id,bound.id,bound.url]);
      });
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
      const limit=arrivalIntakeLimit(cfg,owner,process.env);
      if((cap?.count??limit)>=limit) return {status:429};
      const saved=await one<{id:string;state:string}>(c,sql.create,[candidate,owner,trip,cfg.product,PRICE_CENTS,TERMS,attempt]);
      if(!saved) throw new Error("Arrival intake not saved");
      if(!previewRealCheckoutBlocked({test:cfg.mode==="test",origin:cfg.origin,fixture:previewFixture(cfg,owner,{trip})}))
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
    intakeOpen:arrivalIntakeOpen(cfg.mode,cfg.origin)},ready?200:503);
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
      return json({mode:cfg.mode,intakeOpen:arrivalIntakeOpen(cfg.mode,cfg.origin),...health});
    }
    if(req.method==="GET"&&id===null) return json({orders:await transaction(cfg,async c=>(await c.query(sql.queue)).rows)});
    if(req.method==="POST"&&id===null){
      const input=await body(req);
      if(input?.action==="probeCheckout"){
        const milliseconds=Date.parse(process.env.ARRIVAL_ORDERS_LIVE_CHECKOUT_PROBE_UNTIL??"")-Date.now();
        const id=process.env.ARRIVAL_ORDERS_LIVE_CHECKOUT_PROBE_ID??"";
        if(Object.keys(input).length!==1||cfg.mode!=="live"||!(milliseconds>0&&milliseconds<=25*60_000)||
          !isId(id)||arrivalIntakeOpen(cfg.mode,cfg.origin)) return error(404);
        // Do not create a local order or expose a usable payment URL to anyone.
        const fixture={id,version:1,product:cfg.product};
        const pending=await provider(cfg,"checkouts",{product_id:cfg.product,request_id:id,units:1,
          success_url:returnUrl(fixture,cfg),metadata:checkoutMetadata(fixture,cfg)});
        return verifyCheckout(fixture,pending,cfg)?json({verified:true}):json({verified:false},503);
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
        if(row.state!=="submitted") return error(409);
        const quote=validateQuote(row,input,new Date());
        if(!quote) return error(400);
        const saved=await one(c,sql.quote,[id,{airport:quote.airport,terminal:quote.terminal,localTime:quote.localTime,hotel:quote.hotel},quote.quoteExpires,quote.dueAt]);
        if(!saved) return error(409);
        const suppressed=cfg.mode==="live" && row.trip.flight==="ZZ0001" && row.trip.hotel==="GOEAST INTERNAL QA - NOT A CUSTOMER";
        if(!suppressed) await c.query(sql.enqueueNotice,[id,"buyer_quote"]);
        return json({state:"quoted",buyerNotice:suppressed?"suppressed":"pending"});
      }
      return input.action==="approve"?publishArrivalReport(c,cfg,row,input):error(409);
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

/** Reconcile an actual full provider refund without relying on webhook replay. Preview test fixture only. */
export async function reconcileArrivalPreviewRefund(id:string,transactionId:string){
  const cfg=config();
  if(!cfg||cfg.mode!=="test"||!allowAutomaticPreview(process.env)||process.env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes"||
    !isId(id)||!providerId(transactionId,"tran_")) return false;
  const matches=(row:Row|null)=>!!row&&["paid","ready"].includes(row.state)&&row.transaction_id===transactionId&&
    row.product===cfg.product&&row.owner_id===cfg.testBuyer&&(previewFixture(cfg,row.owner_id,row)||!!row.verified?.arrivalEvidence);
  const row=await transaction(cfg,c=>one<Row>(c,sql.byId,[id]));
  if(!matches(row))return false;
  const payment=await provider(cfg,"transactions?transaction_id="+encodeURIComponent(transactionId));
  if(!verifiedPreviewRefund(row,payment))return false;
  return transaction(cfg,async c=>{
    await c.query(sql.lockPayment,[transactionId]);
    const latest=await one<Row>(c,sql.lock,[id]);
    if(!matches(latest)||!verifiedPreviewRefund(latest,payment))return false;
    await c.query(sql.block,[transactionId,"reconciled:"+transactionId,"refund.created"]);
    await c.query(sql.revoke,[transactionId]);
    return true;
  });
}

async function commitArrivalPayment(c:PoolClient,cfg:Config,id:string,txn:string,checkout:any,tx:any,previewEligible:boolean,recovery:boolean){
  // Shared lock orders settlement against refunds/disputes and competing recovery calls.
  await c.query(sql.lockPayment,[txn]);
  const latest=await one<Row>(c,sql.lock,[id]);
  if(!latest||latest.state!=="quoted")return false;
  const blocked=await one(c,sql.getBlock,[txn]);
  return applyArrivalPayment(c,cfg,latest,txn,checkout,tx,previewEligible,recovery,!!blocked);
}

export async function reconcileBoundArrivalPreviewPayment(origin:string){
  const cfg=config();
  if(!cfg||origin!==cfg.origin||cfg.mode!=="test"||!allowAutomaticPreview(process.env)||
     process.env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes")return false;
  const row=await transaction(cfg,async c=>{
    // A code-first Preview rollout safely does nothing until the narrow migration is installed.
    const installed=await one<{present:boolean}>(c,"select to_regprocedure('arrival_auto_preview.claim_checkout_probe(uuid)') is not null as present",[]);
    if(!installed?.present)return null;
    const claim=await one<{id:string|null}>(c,"select arrival_auto_preview.claim_checkout_probe($1) as id",[cfg.testBuyer]);
    return claim?.id?one<Row>(c,sql.byId,[claim.id]):null;
  });
  if(!row)return false;
  const result=await fetchBoundPreviewPayment(row,cfg,(path:string)=>provider(cfg,path));
  if(result.kind!=="candidate"||!result.txn)return false;
  const committed=await transaction(cfg,c=>commitArrivalPayment(c,cfg,row.id,result.txn!,result.checkout,result.tx,true,true));
  if(committed)await tryNotice(cfg,row.id,"paid");
  return committed;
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
      !isCreemMode(object.mode,cfg.mode)||object.metadata.offer_id!==OFFER||
      (typeof object.product==="string"?object.product:object.product?.id)!==cfg.product||
      !providerId(object.id,"ch_")) return json({ignored:true});
    const row=await transaction(cfg,c=>one<Row>(c,sql.byId,[object.metadata.order_id]));
    if(!row||row.state==="submitted"||row.product!==cfg.product||String(row.version)!==object.metadata.trip_version||
      object.metadata.arrival_environment!==cfg.mode) return json({ignored:true});
    if(!row.checkout_id) return error(503);
    if(row.checkout_id!==object.id) return json({ignored:true});
    const callbackUrl=new URL(req.url);
    const previewEligible=allowAutomaticPreview(process.env)&&process.env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT==="yes"&&
      row.owner_id===cfg.testBuyer&&
       ((previewFixture(cfg,row.owner_id,row)&&isSyntheticArrivalTestTrip(row.trip,row.verified?.terminal))||
        hasBoundPreviewOrderEvidence(row))&&
      callbackUrl.origin===cfg.origin&&callbackUrl.pathname==="/api/webhooks/creem-arrival-test";
    const previewAdvance=async()=>{
      if(!previewEligible)return true;
      const {advanceVercelArrivalQA}=await import("./arrival-auto-vercel-worker");
      return advanceVercelArrivalQA(row.id,cfg.origin);
    };
    if(row.state!=="quoted"){
      if(row.state==="paid"){
        await tryNotice(cfg,row.id,"paid");
        if(!await previewAdvance())return error(503);
      }
      return json({received:true});
    }
    const checkout=await provider(cfg,"checkouts?checkout_id="+encodeURIComponent(row.checkout_id));
    const txn=checkout?.order?.transaction;
    if(!providerId(txn,"tran_")||txn!==object.order?.transaction||checkout.order.id!==object.order?.id) return error(503);
    const tx=await provider(cfg,"transactions?transaction_id="+encodeURIComponent(txn));
    const shouldNotify=await transaction(cfg,c=>commitArrivalPayment(c,cfg,row.id,txn,checkout,tx,previewEligible,false));
    if(shouldNotify){
      await tryNotice(cfg,row.id,"paid");
      if(!await previewAdvance())return error(503);
    }
    return json({received:true});
  } catch{console.warn("[arrival-orders] webhook operation failed");return error(503);}
}
