"use client";
import { useEffect, useState, type FormEvent } from "react";
import s from "../travel-cards.module.css";
const api="/api/travel-cards/hotel";
type Status={id:string;state:"queued"|"claimed"|"ready"|"payment_pending"|"payment_blocked"|"payment_expired"|"payment_review";payBy?:string|null;readyBy?:string|null;brief?:{hotelA:string;hotelB:string};report?:{pick:"A"|"B";decision:string;reason:string;tradeoff:string;nextAction:string;limits:string;sources:{url:string;label:string;checkedAt:string}[]}|null};
const fields=[["city","City","text","Shanghai"],["checkIn","Check-in","date",""],["checkOut","Check-out","date",""],["hotelA","First hotel (full name)","text","The Peninsula Shanghai"],["hotelB","Second hotel (full name)","text","W Shanghai - The Bund"],["budget","Maximum price per night, including currency","text","USD 400"] ] as const;
function chinaTime(value:string){
 return new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Shanghai",dateStyle:"medium",timeStyle:"short"}).format(new Date(value))+" China time";
}
export default function HotelRequest({preview=true,loginPath="/login"}:{preview?:boolean;loginPath?:string}){
 const [signed,setSigned]=useState(false),[loading,setLoading]=useState(true),[canOrder,setCanOrder]=useState(false),[busy,setBusy]=useState(false),[problem,setProblem]=useState("");
 const [requests,setRequests]=useState<Status[]>([]),[order,setOrder]=useState<Status|null>(null);
 async function list(signal?:AbortSignal){
  const r=await fetch(api,{cache:"no-store",signal});
  if(!r.ok){if(r.status===401){setSigned(false);return;}throw Error((await r.json()).error);}
  const v=await r.json();setSigned(true);setRequests(v.requests);setCanOrder(v.canOrder===true);
 }
 useEffect(()=>{const c=new AbortController();
  fetch(api,{cache:"no-store",signal:c.signal}).then(async r=>{
   if(r.status===401||c.signal.aborted)return;
   const v=await r.json();if(!r.ok)throw Error(v.error);
   if(!c.signal.aborted){setSigned(true);setRequests(v.requests);setCanOrder(v.canOrder===true);
    const id=new URLSearchParams(window.location.search).get("id");
    if(id&&/^[0-9a-f-]{36}$/i.test(id)) {
      const result=await fetch(api+"?id="+encodeURIComponent(id),{cache:"no-store",signal:c.signal});
      if(result.ok&&!c.signal.aborted)setOrder(await result.json());}
   }
  }).catch((e)=>{if(!c.signal.aborted)setProblem(e.message);}).finally(()=>{if(!c.signal.aborted)setLoading(false);});
  return ()=>c.abort();
 },[]);
 async function call(input:object){
  const r=await fetch(api,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(input)});
  const v=await r.json();if(!r.ok)throw Error(v.error);return v;
 }
 async function open(id:string){
  const r=await fetch(api+"?id="+encodeURIComponent(id),{cache:"no-store"});
  const v=await r.json();if(!r.ok)throw Error(v.error);setOrder(v);
 }
 async function act(work:()=>Promise<void>){setBusy(true);setProblem("");try{await work();}catch(e){setProblem(e instanceof Error?e.message:"Try again.");}finally{setBusy(false);}}
 const onSign=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=new FormData(e.currentTarget);
   void act(async()=>{await call({action:"signin",password:f.get("password")});setSigned(true);await list();});};
 const onSubmit=(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const form=e.currentTarget;const brief=Object.fromEntries(new FormData(form));
   void act(async()=>{const accepted=await call({action:"submit",brief});setOrder(accepted);form.reset();await open(accepted.id);await list();});};
 return <main className={s.page}><header className={s.hero}><p className={s.kicker}>{preview?"GOEAST / PRIVATE PREVIEW":"GOEAST / HOTEL DECISION CARD"}</p>
 <h1>Which hotel should I book?</h1><p>Send us two hotels and what matters on this trip. Get a clear pick, when the other hotel would be better, and what to check before booking.</p>
 <p className={s.note}>{preview?"Staff test only. US$9.90 simulated at checkout; no real charge. No booking, live rates, or room availability.":"US$9.90 one time. A private comparison report, not a hotel booking, live rate or room availability check."}</p><div className="flex flex-wrap gap-3">
 <a className={s.secondary} href={preview?"/china-travel-cards":"/pricing#travel-services"}>Back to travel services</a>
 {!preview&&<a className={s.secondary} href="/china-travel-cards/hotel/sample">See a free hotel example</a>}
 </div></header>
 {problem&&<p role="alert" className={s.sample}>{problem}</p>}
 {loading?<p role="status">Checking your session…</p>:!signed?(preview?<form className={s.sample} onSubmit={onSign}><h2>Preview sign-in</h2><label className={s.field}>Test account password<input autoComplete="current-password" name="password" type="password" required maxLength={128}/></label><button className={s.primary} disabled={busy}>Sign in</button></form>:<p className={s.sample}><a href={loginPath}>Sign in to GoEast to see your orders or start a new comparison</a></p>):<>
 {canOrder?<form className={s.sample} onSubmit={onSubmit}><h2>Compare two hotels</h2><div className={s.fields}>
 {fields.map(([name,label,type,placeholder])=><label key={name} className={s.field}>{label}<input name={name} required type={type} placeholder={placeholder} maxLength={120}/></label>)}
 </div><label className={s.field}>What matters most, and where will you spend your time?<input name="priority" placeholder="Two days near the Bund. Quiet room. Metro matters more than a view." minLength={12} maxLength={500} required/></label>
 <p>{preview?"Use sample trip details only. ":""}Do not include any booking reference, passport number, or payment details.</p>{!preview&&<p>Submitting is free. You’ll see the delivery deadline and can choose whether to pay.</p>}<button className={s.primary} disabled={busy}>{preview?"Save test request":"Submit my hotel comparison"}</button></form>:<p className={s.sample}>New orders aren’t open right now. You can still check or download an existing order here.</p>}
 {order&&<section className={s.sample} aria-live="polite"><h2>{order.state==="ready"?"Your decision card is ready":order.state==="claimed"?"We’re researching your options":order.state==="payment_pending"?(preview?"Test payment pending":"Payment pending"):order.state==="payment_blocked"?(preview?"Test payment reversed":"Payment reversed"):order.state==="payment_expired"?"Checkout window ended":order.state==="payment_review"?"Payment received after the deadline":"Request received"}</h2>
 {order.state==="payment_pending"&&order.payBy&&order.readyBy&&<p>Pay before <strong>{chinaTime(order.payBy)}</strong>. Your PDF will be ready by <strong>{chinaTime(order.readyBy)}</strong>. Please do not use this checkout link after the payment deadline.</p>}
 {order.state==="payment_expired"&&<p>Do not pay using a saved checkout link. Start a new request for a new delivery time.</p>}
 {order.state==="payment_review"&&<p>We need to review this payment before giving you a delivery time. Please do not pay again. If needed, <a href="/contact">contact GoEast support</a>.</p>}
 {(order.state==="queued"||order.state==="claimed")&&order.readyBy&&<p>PDF due by <strong>{chinaTime(order.readyBy)}</strong>.</p>}
 <button className={s.secondary} disabled={busy} onClick={()=>void act(async()=>{await open(order.id);await list();})}>Refresh status</button>
 {canOrder&&order.state==="payment_pending"&&order.payBy&&order.readyBy&&<button className={s.primary} disabled={busy} onClick={()=>void act(async()=>{
   const data=await call({action:"checkout",id:order.id});window.location.assign(data.url);
 })}>{preview?"Continue to Creem test checkout":"Continue to Creem checkout"}</button>}
 {order.report&&<><div className={s.verdict}><strong>{order.report.pick==="A"?order.brief?.hotelA:order.brief?.hotelB}</strong><p>{order.report.decision}</p></div>
 <h3>Why this one</h3><p>{order.report.reason}</p><h3>When to pick the other</h3><p>{order.report.tradeoff}</p><h3>Before booking</h3><p>{order.report.nextAction}</p><h3>What was not verified</h3><p>{order.report.limits}</p>
 <ul>{order.report.sources.map((x)=><li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.label}</a> · Checked {x.checkedAt.slice(0,10)}</li>)}</ul>
 <a className={s.primary} href={api+"?view=pdf&id="+encodeURIComponent(order.id)}>Download PDF</a></>}</section>}
 {!!requests.length&&<section className={s.sample}><h2>Previous requests</h2><ul>{requests.map(x=><li key={x.id}><button className={s.secondary} disabled={busy} onClick={()=>void act(()=>open(x.id))}>{x.brief?.hotelA} vs. {x.brief?.hotelB} · {x.state}</button></li>)}</ul></section>}
 </>}
 </main>;
}
