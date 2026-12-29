"use client";

import { useEffect, useState, type FormEvent } from "react";
import { logEvent } from "@/lib/analytics";

const api="/api/travel-cards/itinerary";
const page="/china-travel-cards/itinerary";
const stateText:Record<string,string>={
 submitted:"Request received. We’ll check whether we can revise the full trip before offering a price.",
 need_info:"We need one more detail before we can offer a price.",
 unavailable:"We couldn’t verify a workable plan. No payment was made.",
 quote_ready:"Your itinerary can be revised. Review the scope before accepting the test offer.",
 test_creating:"The Test checkout is being prepared. If it does not open, refresh status before trying again.",
 test_checkout:"Your Test checkout is ready. No real payment is taken in this Preview.",
 test_fulfilling:"The Test payment is verified and the report is being prepared.",
 payment_review:"This payment needs review. No additional payment is needed.",
 payment_checking:"We can’t confirm the payment status right now. Try refreshing in a moment. Please don’t pay again.",
 payment_refunded:"This payment was refunded. The download is no longer available.",
 payment_partial_refund:"A partial refund was recorded. We’re reviewing access to your report.",
 payment_disputed:"The payment is disputed. We’re reviewing this request.",
 awaiting_simulation:"Offer accepted. Waiting for the Preview payment simulation. No money was taken.",
 queued:"Simulated payment recorded. The report is queued.",
 claimed:"Your revised itinerary is being prepared.",
 ready:"Your revised itinerary is ready.",
 revoked:"This simulated order is closed. The download is no longer available.",
};
type RequestStatus={
 id:string;state:string;version:number;reason?:string;mode?:"creem_test"|"creem_live"|"simulation_only";
 brief:{start:string;end:string;cities:string[]};
 offer?:{cents:number;currency:string;deliveryBy:string;expiresAt:string;digest:string;cities:string[];scope?:string;expired?:boolean;remainingMs?:number};
};
const money=(v:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(v/100);
const dateTime=(v:string)=>new Date(v).toLocaleString("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Shanghai"})+" China time";
const inputClass="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 focus:border-teal-700 focus:outline-teal-700";
const buttonClass="rounded-xl bg-teal-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-900 disabled:opacity-50";
async function from(response:Response):Promise<RequestStatus>{
 const value=await response.json();
 if(!response.ok)throw new Error(value.error||"Your Preview request could not be loaded.");
 return value;
}

type OwnOrder={id:string;state:string;createdAt:string};
const liveLabels:Record<string,string>={quote_ready:"Your offer is ready. Review its scope and delivery time before paying.",
 test_creating:"We’re preparing your checkout. If it doesn’t open, refresh before trying again.",
 test_checkout:"Your checkout is ready. The report starts once we verify payment.",
 queued:"Payment confirmed. Your report is waiting to be prepared."};
export default function ItineraryRequest({initialId,providerTest=false,live=false,intakeOpen=true}:{initialId:string;providerTest?:boolean;live?:boolean;intakeOpen?:boolean}){
 const [current,setCurrent]=useState<RequestStatus|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [agreed,setAgreed]=useState(false);
 const [items,setItems]=useState<OwnOrder[]>([]);
 const [expiredOffer,setExpiredOffer]=useState("");
 const offer=current?.offer;
 const offerExpired=Boolean(live&&offer&&(offer.expired||expiredOffer===offer.digest));
 useEffect(()=>{
  if(!live||!offer||offer.expired)return;
  const delay=offer.remainingMs??Math.max(0,Date.parse(offer.expiresAt)-Date.now());
  const timer=window.setTimeout(()=>setExpiredOffer(offer.digest),Math.min(delay,3_600_000));
  return ()=>window.clearTimeout(timer);
 },[live,offer]);
 useEffect(()=>{
  if(!live||initialId)return;
  let active=true;
  fetch(api+"?view=mine",{cache:"no-store",redirect:"error"}).then(async r=>r.ok?await r.json():null).then(v=>{
   if(active&&Array.isArray(v?.items))setItems(v.items);
  }).catch(()=>{});
  return ()=>{active=false;};
 },[initialId,live]);
 useEffect(()=>{
  if(!initialId)return;
  let active=true;
  fetch(api+"?id="+encodeURIComponent(initialId),{cache:"no-store",redirect:"error"}).then(from).then(v=>{if(active)setCurrent(v);})
   .catch(e=>{if(active)setError(e.message);});
  return ()=>{active=false;};
 },[initialId]);

 async function refresh(){
  if(!current)return;
  setBusy(true);setError("");
  try{
   const result=await from(await fetch(api+"?id="+current.id,{cache:"no-store",redirect:"error"}));
   if(result.offer?.digest!==current.offer?.digest)setAgreed(false);
   setCurrent(result);
  }
  catch(e){setError(e instanceof Error?e.message:"Couldn't refresh the request.");}
  finally{setBusy(false);}
 }
 async function send(payload:unknown, newSubmission=false){
  setBusy(true);setError("");
  try{
   const result=await from(await fetch(api,{method:"POST",redirect:"error",headers:{"content-type":"application/json"},body:JSON.stringify(payload)}));
   setAgreed(false);
   setCurrent(result);
   if(newSubmission&&result.state==="submitted")logEvent("itinerary_request_submitted",{mode:live?"live":"preview"});
   window.history.replaceState(null,"",page+"?id="+result.id);
  }catch(e){setError(e instanceof Error?e.message:"Couldn't save the request.");}
  finally{setBusy(false);}
 }
 async function openProviderCheckout(){
  if(!current?.offer||!agreed||offerExpired)return;
  setBusy(true);setError("");
  try{
   const r=await fetch(api+(live?"/checkout":"/test-checkout"),{method:"POST",redirect:"error",headers:{"content-type":"application/json"},
    body:JSON.stringify({id:current.id,version:current.version,quoteDigest:current.offer.digest,acknowledged:true})});
   const result=await r.json();
   if(!r.ok||result.mode!==(live?"creem_live":"creem_test")||typeof result.url!=="string")throw new Error(result.error||"Checkout is unavailable.");
   const u=new URL(result.url);
   if(!["https://checkout.creem.io","https://www.creem.io","https://creem.io"].includes(u.origin))throw new Error("Checkout is unavailable.");
   window.location.assign(u.href);
  }catch(e){setError(e instanceof Error?e.message:"Checkout is unavailable.");setBusy(false);}
 }
 async function sendClarification(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!current)return;
  const answer=String(new FormData(event.currentTarget).get("answer")??"").trim().replace(/\s+/g," ");
  if(!answer)return;
  await send({action:"clarify",id:current.id,version:current.version,answer});
 }
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const data=new FormData(event.currentTarget);
  const lines=(key:string)=>String(data.get(key)??"").split(/\r?\n/).map(x=>x.trim().replace(/\s+/g," ")).filter(Boolean);
  await send({action:"submit",brief:{start:data.get("start"),end:data.get("end"),cities:lines("cities"),
    fixed:lines("fixed").map(description=>({description})),goal:String(data.get("goal")??"").trim().replace(/\s+/g," ")}},true);
 }
 return <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_16rem]">
  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-7">
   {!current&&items.length>0&&<div className="mb-6 rounded-xl bg-slate-50 p-4">
    <h2 className="font-semibold">Your requests</h2>
    <ul className="mt-2 space-y-2">{items.map(order=><li key={order.id}><a className="text-sm text-teal-800 underline" href={page+"?id="+order.id}>Request from {dateTime(order.createdAt)}</a></li>)}</ul>
   </div>}
   {current?<div className="space-y-4">
    <h2 className="text-xl font-semibold text-slate-950">Your request</h2>
    <p className="text-slate-700">{current.brief.cities.join(" → ")}<br/>{current.brief.start} to {current.brief.end}</p>
    <p role="status" className="rounded-xl bg-teal-50 p-4 font-medium text-teal-950">{offerExpired&&current.state==="quote_ready"?"This offer expired. No payment has been taken.":offerExpired&&current.state==="test_checkout"?"Keep checking the existing checkout status here. Do not pay again. Contact support if the status doesn’t change.":live?(liveLabels[current.state]??stateText[current.state]):current.state==="queued"&&current.mode==="creem_test"?"Test payment verified. Your report is queued.":stateText[current.state]}</p>
    {current.reason&&<p className="text-sm text-slate-700">{current.reason}</p>}
    {live&&current.state==="submitted"&&<p className="text-sm text-slate-700">No payment has been taken. Save this link and return here to see our question or offer. You can also reopen this request under My requests.</p>}
    {live&&current.state==="need_info"&&<form className="space-y-3" onSubmit={sendClarification}>
     <label className="block text-sm font-medium">Add the requested detail<textarea name="answer" className={inputClass} rows={3} maxLength={550} required/></label>
     <p className="text-sm text-slate-600">Share only the detail we asked for. Don’t enter passport or booking confirmation numbers.</p>
     <button type="submit" className={buttonClass} disabled={busy}>Send detail</button>
    </form>}
    {intakeOpen&&offerExpired&&current.state==="quote_ready"&&<button type="button" className={buttonClass} disabled={busy} onClick={()=>send({action:"refresh_offer",id:current.id,version:current.version})}>Request an updated offer</button>}
    {intakeOpen&&!offerExpired&&(current.state==="quote_ready"||((providerTest||live)&&current.state==="test_checkout"))&&current.offer&&<div className="space-y-3 rounded-xl border border-slate-200 p-4">
     <p><strong>{money(current.offer.cents)}{live?" one-time":" test offer"}</strong> · One revised PDF</p>
     <p className="text-sm text-slate-700">Route: {current.offer.cities.join(" → ")}</p>
     {current.offer.scope&&<p className="text-sm text-slate-700">{current.offer.scope}</p>}
     <p className="text-sm text-slate-700">Accept by {dateTime(current.offer.expiresAt)}. {live?"Delivery by":"Test delivery by"} {dateTime(current.offer.deliveryBy)}.</p>
     <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={agreed} onChange={e=>setAgreed(e.target.checked)}/>{live?"I’ve reviewed what’s included and the delivery time.":"I understand that no money will be charged."}</label>
     <button type="button" className={buttonClass} disabled={busy||!agreed} onClick={()=>(providerTest||live)?openProviderCheckout():send({action:"accept",id:current.id,version:current.version,quoteDigest:current.offer?.digest,acknowledged:agreed})}>{live?"Continue to secure checkout":providerTest?"Open Creem Test checkout":"Accept simulated offer"}</button>
    </div>}
    <div className="flex flex-wrap items-center gap-3">
     {current.state==="ready"&&<a className={buttonClass} href={api+"?view=pdf&id="+current.id}>Download revised PDF</a>}
     <button type="button" onClick={refresh} disabled={busy} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-50">Refresh status</button>
     <a className="text-sm text-teal-800 underline" href={page}>{live?"My requests":"Start a different test request"}</a>
    </div>
   </div>:initialId?<p className="text-sm text-slate-600">{error?<a href={page} className="underline">{live?"My requests":"Start a new test request"}</a>:"Loading your request…"}</p>:
   !intakeOpen?<p>New requests are closed. Choose an existing request above to check its status.</p>:<form onSubmit={submit} className="space-y-4">
    <h2 className="text-xl font-semibold text-slate-950">Tell us about your trip</h2>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
     <label className="text-sm font-medium">Arrival date<input required type="date" name="start" className={inputClass}/></label>
     <label className="text-sm font-medium">Departure date<input required type="date" name="end" className={inputClass}/></label>
    </div>
    <label className="block text-sm font-medium">Cities in the order you’re considering
     <textarea required name="cities" rows={3} className={inputClass} placeholder={"Beijing\nXi'an\nChengdu"}/>
    </label>
    <label className="block text-sm font-medium">Plans we should keep <span className="font-normal text-slate-500">(optional, one per line)</span>
     <textarea name="fixed" rows={3} className={inputClass} placeholder="Example: keep the March 20 flight from Shanghai Pudong."/>
    </label>
    <label className="block text-sm font-medium">What do you most want to get right?
      <textarea required name="goal" rows={2} className={inputClass} placeholder="Example: less time transferring, more time in Chengdu."/>
    </label>
    <p className="text-sm text-slate-600">{!live&&"Use fictional details for testing. "}Do not enter passport or booking confirmation numbers.</p>
    <button type="submit" className={buttonClass} disabled={busy}>{busy?"Submitting…":"Submit for review"}</button>
   </form>}
   {error&&<p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
  </section>
  <aside className="self-start rounded-2xl bg-slate-50 p-5 text-sm text-slate-700">
   <h2 className="font-semibold text-slate-950">What you’ll get</h2>
   <ul className="mt-3 list-disc space-y-2 pl-4">
    <li>A revised route and a day-by-day plan.</li>
    <li>Stations, what to book first, and what to recheck later.</li>
    <li>Sources and backups for the important connections.</li>
   </ul>
   <p className="mt-4">{live?"Your offer appears here only after we’ve reviewed your trip and confirmed we can help. This service does not book tickets or guarantee schedules or availability.":"You’ll see a price only if we can verify a workable plan. This Preview does not book tickets or charge you."}</p>
  </aside>
 </div>;
}
