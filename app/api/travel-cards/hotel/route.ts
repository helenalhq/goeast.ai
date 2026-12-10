import { createArrivalPreviewClient, ARRIVAL_PREVIEW_EMAIL } from "@/lib/arrival-preview-auth";
import { hotelPreviewDb as db } from "@/lib/hotel-preview-db";
import { hotelPaymentConfigured, startHotelCheckout, syncHotelCheckout } from "@/lib/hotel-payment-runtime";
import { parseBrief, parseReport, hotelOperatorSql, hotelSql, renderHotelPdf, type Brief, type Report } from "@/lib/hotel-card";
import { HOTEL_ORIGIN,hotelCheckoutWindow } from "@/lib/hotel-checkout.mjs";
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
export const runtime="nodejs";
const headers={"cache-control":"private, no-store","x-robots-tag":"noindex, nofollow","x-content-type-options":"nosniff"};
const json=(v:unknown,status=200)=>Response.json(v,{status,headers});
const error=(s:number,message:string)=>json({error:message},s);
const uuid=(s:unknown):s is string=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const unavailable=()=>error(404,"Hotel fulfillment preview is unavailable.");
async function buyer(){
 const auth=await createArrivalPreviewClient();
 const current=(await auth?.auth.getUser())?.data.user;
 return current?.id===process.env.ARRIVAL_ORDERS_TEST_BUYER?current?.id:null;
}
function operator(req:Request,oneOrder:boolean):{checkout:string|null}|null{
 const header=req.headers.get("authorization")??"";
 const secret=process.env.ARRIVAL_ORDERS_OPERATOR_TOKEN;
 if(secret&&secret.length>=32){
  const actual=Buffer.from(header),expected=Buffer.from("Bearer "+secret);
  if(actual.length===expected.length&&timingSafeEqual(actual,expected))return {checkout:null};
 }
 // This separately scoped, expiring QA grant cannot list orders and does not
 // rotate the existing operator token. The deployed config only keeps a digest.
 if(!oneOrder||process.env.VERCEL_ENV!=="preview"||process.env.ARRIVAL_ORDERS_MODE!=="test")return null;
 const value=process.env.HOTEL_PREVIEW_QA_GRANT;
 const token=/^Bearer ([a-f0-9]{64})$/.exec(header)?.[1];
 if(!value||value.length>300||!token)return null;
 try {
  const grant=JSON.parse(value),now=Date.now();
  if(!grant||typeof grant.checkout!=="string"||!/^ch_[A-Za-z0-9]{3,64}$/.test(grant.checkout)||
    !Number.isSafeInteger(grant.expires)||grant.expires<=now||grant.expires>now+1_800_000||
    typeof grant.digest!=="string"||!(/^[a-f0-9]{64}$/.test(grant.digest)))return null;
  if(!timingSafeEqual(createHash("sha256").update(token).digest(),Buffer.from(grant.digest,"hex")))return null;
  return {checkout:grant.checkout};
 }catch{return null;}
}
async function body(req:Request){
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json"||!req.body)return null;
 const reader=req.body.getReader(),chunks:Uint8Array[]=[];let n=0;
 for(;;){const next=await reader.read(); if(next.done)break;n+=next.value.length;
   if(n>16_384){await reader.cancel();return null;}chunks.push(next.value);
 }
 try {const v=JSON.parse(Buffer.concat(chunks).toString("utf8"));return v&&typeof v==="object"&&!Array.isArray(v)?v:null;}catch{return null;}
}
function fault(stage:string,e:unknown){
 const code=e&&typeof e==="object"&&"code" in e?String(e.code):"";
 const safe=/^(?:[A-Z][A-Z0-9_]{1,48}|[0-9][A-Z0-9]{4})$/.test(code)?code:e instanceof Error&&/timeout/i.test(e.message)?"TIMEOUT":"UNCLASSIFIED";
 console.warn("[hotel-preview]",stage,safe);
}
export async function GET(req:Request){
 const p=db();if(!p)return unavailable();
 const q=new URL(req.url).searchParams,id=q.get("id"); let stage="operator";
 try{
  if(q.get("view")==="queue"||q.get("view")==="operator"||q.get("view")==="late-payments"){
    if(new URL(req.url).origin!==HOTEL_ORIGIN)return unavailable();
    const scope=operator(req,q.get("view")==="operator");
    if(!scope)return error(403,"Unavailable.");
    if(q.get("view")==="late-payments")return json({payments:(await p.query(hotelOperatorSql.lateQueue)).rows});
    if(q.get("view")==="queue")return json({requests:(await p.query(hotelOperatorSql.listQueue)).rows});
    if(!uuid(id))return error(404,"Paid request not found.");
    const order=(await p.query(hotelOperatorSql.byId,[id,scope.checkout])).rows[0];
    return order?json(order):error(404,"Paid request not found.");
  }
  stage="auth"; const user=await buyer();if(!user)return error(401,"Sign in to the preview test account."); stage="buyer-db";
  if(!id)return json({requests:(await p.query(hotelSql.listOwner,[user])).rows});
  if(!uuid(id))return error(404,"Request not found.");
  if(q.get("view")!=="pdf"&&hotelPaymentConfigured())await syncHotelCheckout(p,id,user);
  const row=(await p.query<{id:string;state:string;brief:Brief;report:Report|null}>(hotelSql.byOwner,[id,user])).rows[0];
  if(!row)return error(404,"Request not found.");
  if(q.get("view")==="pdf"){
   if(row.state!=="ready"||!row.report)return error(409,"Your report is not ready.");
   const pdf=await renderHotelPdf(row.brief,row.report);
   return new Response(Buffer.from(pdf),{headers:{...headers,"content-type":"application/pdf","content-disposition":'attachment; filename="goeast-hotel-decision.pdf"'}});
  }
  return json(row);
 }catch(e){fault(stage,e);return error(503,"Preview storage is not available.");}
}
export async function POST(req:Request){
 const p=db();if(!p)return unavailable();
 try{
  const input=await body(req);if(!input)return error(400,"Invalid request.");
  if(input.action==="claim"||input.action==="publish"){
   if(new URL(req.url).origin!==HOTEL_ORIGIN)return unavailable();
   const scope=operator(req,true);
   if(!scope)return error(403,"Unavailable.");
   if(!uuid(input.id))return error(400,"Invalid request ID.");
   if(input.action==="claim"){
    const row=(await p.query(hotelOperatorSql.claim,[input.id,scope.checkout])).rows[0];
    return row?json(row):error(409,"This request is no longer queued.");
   }
   const row=(await p.query(hotelOperatorSql.byId,[input.id,scope.checkout])).rows[0];
   if(row?.state!=="claimed")return error(409,"Claim the request before publishing.");
   const report=parseReport(input.report,new Date(row.created_at));
   if(!report)return error(400,"A complete answer and two fresh source checks are required.");
   return (await p.query(hotelOperatorSql.publish,[input.id,JSON.stringify(report),scope.checkout])).rows[0]?json({id:input.id,state:"ready"}):error(409,"Already published.");
  }
  if(req.headers.get("origin")!==new URL(req.url).origin)return error(403,"Unavailable.");
  if(input.action==="signin"){
   if(typeof input.password!=="string"||input.password.length<12||input.password.length>128)return error(401,"Test account sign-in failed.");
   const auth=await createArrivalPreviewClient(true);
   const result=await auth?.auth.signInWithPassword({email:ARRIVAL_PREVIEW_EMAIL,password:input.password});
   if(result?.error||!result?.data.session||result.data.user?.id!==process.env.ARRIVAL_ORDERS_TEST_BUYER){
    if(result?.data.session)await auth?.auth.signOut({scope:"local"});
    return error(401,"Test account sign-in failed.");
   }
   return json({signedIn:true});
  }
  const user=await buyer();if(!user)return error(401,"Sign in to the preview test account.");
  if(input.action==="checkout"){
   if(!uuid(input.id)||!hotelPaymentConfigured())return error(404,"Checkout is not available.");
   const checkout=await startHotelCheckout(p,input.id,user);
   return checkout?json(checkout):error(409,"No test checkout is available for this order.");
  }
  if(input.action!=="submit")return error(400,"Invalid request.");
  const brief=parseBrief(input.brief);
  if(!brief)return error(400,"Enter two different hotel names, dates in order, a budget, and your priorities in one line.");
  const window=hotelCheckoutWindow(brief.checkIn);
  if(!window)return error(409,"There is not enough time to deliver before check-in. No payment was taken.");
  const id=randomUUID();
  if(!hotelPaymentConfigured())return error(503,"Test checkout is not configured. No request or charge was created.");
  await p.query("with request as ("+hotelSql.submit+") insert into travel_cards.hotel_payments(id) select id from request",[id,user,JSON.stringify(brief),window.payBy,window.readyBy]);
  return json({id,state:"payment_pending"},201);
 }catch{console.warn("[hotel-preview] write failed");return error(503,"Preview storage is not available.");}
}
