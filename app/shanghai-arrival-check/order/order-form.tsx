"use client";
import ArrivalCoverageLink from "@/components/arrival-coverage-link";
import airports from "@/lib/arrival-airports.json";
import { logEvent } from "@/lib/analytics";
import { useEffect, useRef, useState, type FormEvent } from "react";

const api="/api/arrival-orders/orders";
const base="/shanghai-arrival-check/order";
const attemptSlot="goeast-arrival-intake-attempt-v1";
const pendingRefreshMs=30_000;
const maxPendingPolls=20;
const states:Record<string,string>={
  submitted:"Trip received. We’ll verify your flight terminal and hotel before you can pay. Return here to check your quote.",
  quoted:"Your trip is verified. Confirm the details and delivery time below before paying.",
  paid:"Payment confirmed. We’re preparing a report for this itinerary.",
  ready:"Your report and offline address card are ready.",
  revoked:"This payment is no longer eligible for download. Contact GoEast support if this is unexpected.",
  held:"This payment needs a manual review. Do not pay again; contact GoEast support for help.",
};
type Order = { id:string;state:string;trip:{airport?:keyof typeof airports;date:string;flight:string;hotel:string};verified?:{hotel:string;terminal:string;localTime:string};due_at?:string;quote_expires?:string;subtotal:number;currency:string;can_checkout:boolean;checkout_paused?:boolean;qa_evidence_available?:boolean;qa_quote_available?:boolean;qa_report_available?:boolean;qa_automatic_status?:"awaiting_payment_confirmation"|"generating"|"completed"|"timed_out" };
type Snapshot = {date:string;flight:string;airport:string;terminal:string;localTime:string;cnAddress:string;expiresAt:string};
type Availability = {state:"hold";reason:string}|{state:"eligible";snapshot:Snapshot};
type Draft = {quoteId:string;token:string;amount:number;trip:object};
const holds:Record<string,string>={
  invalid_trip:"Enter the airport, China-local arrival date, flight number and hotel name as shown on your bookings.",
  outside_window:"Checks are available for arrivals tomorrow or the following day, in China local time. Check again closer to arrival.",
  hotel_unverified:"We couldn’t verify the exact hotel branch. Enter the full name from your booking, including the branch.",
  hotel_ambiguous:"More than one branch matches. Enter the exact hotel branch from your booking.",
  route_unverified:"We couldn’t verify a route from this terminal to your hotel at that time.",
  ground_stale:"We don’t have a current airport-to-hotel route for this date.",
  cancelled:"The flight source lists this flight as cancelled. Check with your airline.",
  diverted:"The flight source lists this flight as diverted. Check with your airline.",
};
type History = Pick<Order,"id"|"state"> & {airport?:keyof typeof airports;date:string;flight:string;hotel:string};
const box="mt-5 rounded-2xl border border-[#cadcd5] bg-white p-5";
const input="mt-1 block min-h-11 w-full rounded-lg border border-[#829b93] px-3";
const button="min-h-11 rounded-lg bg-[#086457] px-4 py-2 font-bold text-white disabled:opacity-50";

function formatTime(value:string){
  return new Intl.DateTimeFormat("en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Shanghai"}).format(new Date(value))+" China local time";
}
export default function OrderForm({id,intakeOpen=true,fiveCity=false,preflight=false,draftPreview=false}:{id:string;intakeOpen?:boolean;fiveCity?:boolean;preflight?:boolean;draftPreview?:boolean}){
  const [order,setOrder]=useState<Order>();
  const [history,setHistory]=useState<History[]>([]);
  const [failure,setFailure]=useState("");
  const [evidence,setEvidence]=useState("");
  const [availability,setAvailability]=useState<Availability>();
  const [expired,setExpired]=useState(false);
  const [draft,setDraft]=useState<Draft>();
  const [draftConfirmed,setDraftConfirmed]=useState(false);
  useEffect(()=>{
    if(availability?.state!=="eligible")return;
    const timer=window.setTimeout(()=>setExpired(true),Math.max(0,Date.parse(availability.snapshot.expiresAt)-Date.now()));
    return ()=>window.clearTimeout(timer);
  },[availability]);
  const [confirm,setConfirm]=useState(false);
  const [busy,setBusy]=useState(false);
  const [intakeConflict,setIntakeConflict]=useState(false);
  const attempt=useRef("");
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    const ctl=new AbortController();
    void fetch(api+(id?"?id="+id:""),{cache:"no-store",signal:ctl.signal}).then(async r=>{
      if(!r.ok) throw new Error(r.status===404?"Order not found.":"Could not load orders. Refresh to retry.");
      const result=await r.json();
      if(!ctl.signal.aborted){if(id)setOrder(result.order);else setHistory(result.orders);}
    }).catch(e=>{if(!ctl.signal.aborted)setFailure(e.message);});
    return ()=>ctl.abort();
  },[id,revision]);
  const [receipt,setReceipt]=useState<{quoteId:string;flight:string;date:string;airport:string;terminal:string}>();
  const [receiptFailed,setReceiptFailed]=useState(false);
  useEffect(()=>{
    if(id||!draftPreview)return;
    const ctl=new AbortController();
    void fetch(api+"?view=test-quote-receipt",{cache:"no-store",signal:ctl.signal}).then(async r=>{
      const next=r.ok?(await r.json()).receipt:undefined;
      if(!ctl.signal.aborted){setReceipt(next);setReceiptFailed(r.status>=500);}
    }).catch(()=>{if(!ctl.signal.aborted)setReceiptFailed(true);});
    return ()=>ctl.abort();
  },[id,draftPreview,revision]);
  const autoStatus=order?.qa_automatic_status;
  const confirmingPayment=autoStatus==="awaiting_payment_confirmation";
  const pending=confirmingPayment || order?.state==="submitted" || (order?.state==="paid"&&autoStatus!=="completed"&&autoStatus!=="timed_out");
  useEffect(()=>{
    if(!id||!pending||busy) return;
    let polls=0;
    let lastRefresh=Number.NEGATIVE_INFINITY;
    function refresh(){
      if(document.visibilityState!=="visible"||Date.now()-lastRefresh<1000) return;
      lastRefresh=Date.now();
      setRevision(v=>v+1);
    }
    const timer=window.setInterval(()=>{
      if(document.visibilityState!=="visible") return;
      if(++polls>=maxPendingPolls)window.clearInterval(timer);
      refresh();
    },pendingRefreshMs);
    document.addEventListener("visibilitychange",refresh);
    window.addEventListener("focus",refresh);
    return ()=>{
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",refresh);
      window.removeEventListener("focus",refresh);
    };
  },[id,pending,busy]);
  function clearAttempt(){
    attempt.current="";
    try {sessionStorage.removeItem(attemptSlot);}catch{/* Storage is optional within this page. */}
  }
  async function post(path:string,value:object){
    const intake=path===api;
    setBusy(true);setFailure("");setIntakeConflict(false);
    try {
      const headers:Record<string,string>={"content-type":"application/json"};
      if(intake){
        try {attempt.current ||= sessionStorage.getItem(attemptSlot)??"";}catch{/* Use the in-memory attempt. */}
        attempt.current ||= crypto.randomUUID();
        headers["Idempotency-Key"]=attempt.current;
        try {sessionStorage.setItem(attemptSlot,attempt.current);}catch{/* Use the in-memory attempt. */}
      }
      const r=await fetch(path,{method:"POST",headers,body:JSON.stringify(value)});
      const data=await r.json();
      if(!r.ok){
        if(intake&&r.status===409){
          setIntakeConflict(true);
          throw new Error("This attempt is already linked to an earlier trip. Check My orders before starting a separate submission.");
        }
        throw new Error(data.error);
      }
      if(intake){
        const trip=value as {hotel?:string;flight?:string};
        const internalQa=trip.hotel?.trim()==="GOEAST INTERNAL QA - NOT A CUSTOMER" && trip.flight?.trim().toUpperCase()==="ZZ0001";
        if(r.status===201&&!internalQa&&window.location.hostname!=="preview.goeast.ai") logEvent("arrival_trip_submitted");
        clearAttempt();
      }
      window.location.assign(data.url??(base+"?id="+encodeURIComponent(data.id)));
    } catch(e){
      setFailure(e instanceof Error?e.message:"Something went wrong.");
      if(intake)setRevision(v=>v+1);
    }
    finally{setBusy(false);}
  }
  async function checkTripEvidence(){
    setBusy(true);setFailure("");setEvidence("");
    try{
      const r=await fetch(api+"?action=previewTripEvidence",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id})});
      const data=await r.json();
      if(!r.ok)throw new Error(data.error);
      const reasons:Record<string,string>={airport_unverified:"No reviewed route for this airport.",hotel_unverified:"Hotel branch could not be verified.",
        route_unverified:"Pickup route could not be verified for the arrival terminal.",terminal_missing:"Arrival terminal was missing.",
        ground_out_of_date:"Hotel or transport sources need another review.",invalid_trip:"The arrival date is invalid or outside the rehearsal window.",
        outside_primary_window:"The flight date is outside the lookup window."};
      setEvidence(data.state==="evidence_verified"
        ? `Flight: ${data.arrival.terminal} at ${data.arrival.localTime} China time. ${data.hotel.name}: ${data.hotel.cnAddress}. ${data.transport.description}. Room reservation not verified. ${data.checkoutAllowed===true?"Test checkout is available for this verification only.":"Checkout is not enabled for this rehearsal."}`
        : `Could not verify this itinerary. ${reasons[data.reason]??"The flight source did not confirm the itinerary."} Checkout remains closed.`);
      if(data.checkoutAllowed===true)setRevision(v=>v+1);
    }catch(e){setFailure(e instanceof Error?e.message:"Could not verify the itinerary.");}
    finally{setBusy(false);}
  }
  async function publishFixture(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const bundle=new FormData(e.currentTarget).get("bundle");
    if(!(bundle instanceof File)||bundle.size>3_700_000){setFailure("Choose a valid QA report bundle.");return;}
    try {
      const payload=JSON.parse(await bundle.text());
      await post(api+"?action=previewFixtureReport",{pdf:payload.pdf,png:payload.png,manifest:payload.manifest,id});
    }catch{setFailure("Choose a valid QA report bundle.");}
  }
  async function confirmDraft(){
    if(!draft||expired||busy||draftConfirmed)return;
    setBusy(true);setFailure("");
    try{
      const r=await fetch(api+"?action=claimDraftQuote",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({quoteId:draft.quoteId,token:draft.token,trip:draft.trip})});
      if(!r.ok||(await r.json()).state!=="draft_confirmed")throw Error("Could not confirm quote");
      setDraftConfirmed(true);setRevision(v=>v+1);
    }catch{
      setDraft(undefined);setAvailability(undefined);
      setFailure("This quote could not be confirmed. Check the itinerary again for a fresh quote. You were not charged.");
    }finally{setBusy(false);}
  }
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    const itinerary={date:form.get("date"),flight:form.get("flight"),hotel:form.get("hotel"),airport:fiveCity?form.get("airport"):"PVG"};
    if(preflight){
      setBusy(true);setFailure("");setAvailability(undefined);setExpired(false);setDraft(undefined);setDraftConfirmed(false);
      const trip={...itinerary,termsAccepted:form.get("terms")==="on",preferences:[]};
      void fetch(api+"?action="+(draftPreview?"draftQuote":"preflight"),{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(draftPreview?{trip}:itinerary)})
        .then(async r=>{
          if(!r.ok)throw Error("We couldn’t check this itinerary right now. Try again or use the free arrival guide.");
          const data=await r.json();
          if(draftPreview&&data.preview&&typeof data.token==="string"){
            const {evidence,quoteId,price,expiresAt}=data.preview;
            setAvailability({state:"eligible",snapshot:{...evidence,expiresAt}});
            setDraft({quoteId,token:data.token,amount:price.amount,trip});
          }else setAvailability(data);
        }).catch(()=>setAvailability({state:"hold",reason:"source_unavailable"}))
        .finally(()=>setBusy(false));
      return;
    }
    void post(api,{...itinerary,preferences:form.getAll("preferences"),termsAccepted:form.get("terms")==="on"});
  }
  return <>
    {failure&&<p role="alert" className="mt-4 text-red-800">{failure}</p>}
    {id ? <section className={box}>
      <a href={base} className="underline">Back to my orders</a>
      <p className="mt-3 font-semibold" aria-live="polite">{autoStatus==="completed"?"Your automatic test report is ready.":
        autoStatus==="timed_out"?"Test report generation timed out. Do not pay again.":confirmingPayment?"We’re checking whether your payment went through. If you already paid, please do not pay again.":order?states[order.state]:"Loading order…"}</p>
      {autoStatus&&<a className="mt-3 inline-block underline" href={base+"/automatic?id="+encodeURIComponent(id)}>{confirmingPayment?"Check payment and report status":"Open automatic test report"}</a>}
      {pending&&<p className="mt-2 text-sm text-[#38594e]">
        Bookmark this <a className="underline" href={base+"?id="+encodeURIComponent(id)}>Order link</a> and sign in with
        the same account to {order?.state==="submitted"?"check your quote":confirmingPayment?"check payment status":"download your report"}.
        {" "}<a className="underline" href="mailto:help@goeast.ai">Contact support</a> if you need help.
      </p>}
      {order&&<dl className="my-4 grid gap-2">
        <div><dt className="font-bold">Flight</dt><dd>{order.trip.flight} · {order.trip.date} · {order.trip.airport??"PVG"} {order.verified?.terminal} {order.verified?.localTime}</dd></div>
        <div><dt className="font-bold">Hotel</dt><dd>{order.verified?.hotel??order.trip.hotel}</dd></div>
        {order.due_at&&<div><dt className="font-bold">Delivery by</dt><dd>{formatTime(order.due_at)}</dd></div>}
      </dl>}
      {!confirmingPayment&&order?.qa_evidence_available&&<button type="button" className={button} disabled={busy}
        onClick={()=>void checkTripEvidence()}>Check itinerary sources (Preview)</button>}
      {evidence&&<p className="mt-3" role="status">{evidence}</p>}
      {order?.qa_quote_available&&order.state==="submitted"&&<button type="button" className={button} disabled={busy}
        onClick={()=>void post(api+"?action=previewFixtureQuote",{id})}>Create fictional Preview quote</button>}
      {confirmingPayment&&order?.can_checkout&&<details className="mt-4">
        <summary className="cursor-pointer underline">I left checkout before paying</summary>
        <p className="my-2 text-sm">Only continue if you did not submit a payment. This reopens the same checkout.</p>
        <button type="button" className={button} disabled={busy} onClick={()=>void post(api+"?action=checkout",{id,acceptedQuote:true})}>Resume original checkout</button>
      </details>}
      {!confirmingPayment&&order?.state==="quoted" && (order.quote_expires&&order.can_checkout?<>
        <p className="mb-2">US$ {(order.subtotal/100).toFixed(2)} once. Any applicable tax is shown at checkout. Quote expires {formatTime(order.quote_expires)}.</p>
        <label className="mb-4 flex items-center gap-2"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> I confirm this itinerary and delivery time.</label>
        <button className={button} disabled={!confirm||busy} onClick={()=>void post(api+"?action=checkout",{id,acceptedQuote:true})}>Continue to checkout</button>
      </>:<p>{!order.checkout_paused&&intakeOpen?"This quote expired. Contact support for a new quote. Do not reuse a checkout link.":"Checkout is paused. Please do not use a previously opened checkout link."}</p>)}
      {order?.qa_report_available&&!autoStatus&&order.state==="paid"&&<form className="mb-4" onSubmit={publishFixture}>
        <label className="block">Fictional Preview report bundle
          <input className={input} type="file" name="bundle" accept=".json,application/json" required/>
        </label>
        <button className={button} type="submit" disabled={busy}>Publish fictional Preview report</button>
      </form>}
      {order?.state==="ready"&&<div className="flex flex-wrap gap-4">
        <a className="underline" href={api+"?id="+id+"&file=pdf"}>Download your PDF</a>
        <a className="underline" href={api+"?id="+id+"&file=png"}>Save offline address card</a>
      </div>}
      {order?.state!=="ready"&&<button type="button" className="mt-3 block min-h-11 underline" onClick={()=>{setFailure("");setRevision(v=>v+1);}}>Refresh status</button>}
    </section>:<>
      {(intakeOpen||preflight) ? <form className={box} onSubmit={submit} onChange={()=>{if(preflight){setAvailability(undefined);setDraft(undefined);setDraftConfirmed(false);}}}>
        <fieldset disabled={preflight&&busy}>
        <h2 className="text-xl font-bold">{preflight?"Check your airport-to-hotel itinerary":fiveCity?"Submit your airport-to-hotel itinerary":"Submit your Pudong (PVG) itinerary"}</h2>
        <p className="mt-2">{preflight?"We check the dated flight, terminal and hotel route. No order is created and no payment is taken.":"No payment now. We check the flight and hotel before offering a quote."}</p>
        {fiveCity&&<label className="mt-4 block">Arrival airport
          <select className={input} name="airport" defaultValue="" required>
            <option value="" disabled>Choose the airport on your ticket</option>
            {Object.entries(airports).map(([code,place])=><option key={code} value={code}>{place.name} ({code})</option>)}
          </select>
        </label>}
        <p className="mt-2 text-sm text-[#38594e]">
          Don’t see your airport? <ArrivalCoverageLink className="font-semibold underline underline-offset-4"/>
        </p>
        <div className="mt-4">
          <label htmlFor="arrival-date">{fiveCity?"Arrival date (China local time)":"Arrival date in Shanghai"}</label>
          <input className={input} id="arrival-date" name="date" type="text" placeholder="YYYY-MM-DD"
            pattern="[0-9]{4}-[0-9]{2}-[0-9]{2}" maxLength={10} spellCheck={false} autoComplete="off"
            aria-describedby="arrival-date-format" required/>
          <p id="arrival-date-format" className="mt-1 text-sm text-[#38594e]">Use year-month-day, like 2027-03-18. For an overnight flight, use the date you land in China, not the date you depart.</p>
        </div>
        <label className="mt-4 block">Flight number <input className={input} name="flight" required maxLength={12} autoCapitalize="characters" placeholder="e.g. CX368"/></label>
        <label className="mt-4 block">Full hotel name or address <input className={input} name="hotel" required maxLength={120}/></label>
        <p className="mt-1 text-sm">Do not include passport numbers, booking codes, or payment details.</p>
        {!preflight&&<><fieldset className="my-5">
          <legend className="font-bold">What should we plan around? (optional)</legend>
          {([["no_mobile_data","No mobile data"],["no_mobile_payments","No mobile payments"],["extra_luggage","Extra luggage"]] as const).map(([value,label])=>
            <label key={value} className="flex min-h-10 items-center gap-2"><input type="checkbox" name="preferences" value={value}/>{label}</label>)}
        </fieldset>
        <div className="my-5 flex items-start gap-2"><input id="arrival-terms" type="checkbox" name="terms" required/><div><label htmlFor="arrival-terms">I agree that GoEast may use these details to prepare my quote and report.</label>{" "}<a href="/privacy" className="underline">Privacy</a>{" · "}<a href="/terms" className="underline">Terms</a></div></div></>}
        {preflight&&draftPreview&&<label className="my-4 flex gap-2"><input type="checkbox" name="terms" required/> I agree to use these details to check this test itinerary.</label>}
        <button className={button+" mt-4"} disabled={busy||intakeConflict}>{preflight?(busy?"Checking…":"Check my itinerary"):"Submit trip for review"}</button>
        {intakeConflict&&<button type="button" className="mt-3 block min-h-11 underline" onClick={()=>{
          clearAttempt();setIntakeConflict(false);setFailure("Ready for a separate order. Review the new itinerary before submitting.");
        }}>Start a separate submission</button>}
        </fieldset>
        {preflight&&availability&&<div role="status" className="mt-4 rounded-xl bg-[#ebf5f1] p-4">
          {availability.state==="eligible"&&!expired?<>
            <p className="font-bold">Flight, terminal and hotel route verified</p>
            <p>{availability.snapshot.flight} · {availability.snapshot.date} · {availability.snapshot.airport} {availability.snapshot.terminal} · {availability.snapshot.localTime} China local time</p>
            <p lang="zh">{availability.snapshot.cnAddress}</p>
            <p>No booking was verified. Checkout is not available.</p>
            {draft&&<div className="mt-3">
              <p className="font-semibold">Test quote: US${(draft.amount/100).toFixed(2)} one time</p>
              <p>Confirm by {formatTime(availability.snapshot.expiresAt)}. No payment will be taken.</p>
              {draftConfirmed?<p>Test quote confirmed. No order was created and no payment was taken.</p>:
                <button type="button" className={button+" mt-2"} disabled={busy} onClick={()=>void confirmDraft()}>Confirm test quote</button>}
            </div>}
          </>:<p>{availability.state==="eligible"?"The check has expired. Check again for current information.":holds[availability.reason]??"We couldn’t verify this itinerary from current sources. Check the airline details or try again closer to arrival."}</p>}
          <a className="mt-2 inline-block underline" href="/china-arrival-guide">Open the free arrival guide</a>
        </div>}
      </form> : <p role="status">New orders and checkout are paused. You can still open and download existing reports below.</p>}
      {draftPreview&&receipt&&<section className={box}>
        <h2 className="text-xl font-bold">Latest confirmed test quote</h2>
        <p>{receipt.flight} · {receipt.date} · {receipt.airport} {receipt.terminal}</p>
        <p>Preview only, not for travel. Available for 24 hours after confirmation.</p>
        <div className="mt-2 flex flex-wrap gap-4">
          <a className="underline" href={api+"?view=test-quote-receipt&quote="+receipt.quoteId+"&file=pdf"}>Download test report (PDF)</a>
          <a className="underline" href={api+"?view=test-quote-receipt&quote="+receipt.quoteId+"&file=png"}>Download test address card (PNG)</a>
        </div>
      </section>}
      {draftPreview&&receiptFailed&&<p role="status">Test downloads are temporarily unavailable. Refresh to retry. Do not submit another trip.</p>}
      {history.length>0&&<section className={box}>
        <h2 className="text-xl font-bold">My orders</h2>
        <ul>{history.map(o=><li key={o.id} className="mt-3 border-t border-[#cadcd5] pt-2"><a className="underline" href={base+"?id="+o.id}>{o.flight} · {o.date} · {o.airport??"PVG"} · {o.hotel}</a><p className="text-sm">{states[o.state]}</p></li>)}</ul>
      </section>}
    </>}
  </>;
}
