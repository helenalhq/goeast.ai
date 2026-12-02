"use client";

import { useEffect, useState } from "react";

const labels={
  awaiting_payment_confirmation:"We’re checking whether your payment went through. If you already paid, please do not pay again.",
  generating:"Generating your report",completed:"Report ready",timed_out:"Generation timed out",
  refunded:"A refund was issued. This report is no longer available to download.",
  payment_review:"This payment is under review. No report is available. Please do not pay again; contact GoEast support if you need help.",
  unavailable:"This report is no longer available to download. Contact GoEast support if this is unexpected.",
};
type State=keyof typeof labels;
export default function AutomaticStatus({id}:{id:string}){
  const url="/api/arrival-orders/automatic?id="+encodeURIComponent(id);
  const [version,refresh]=useState(0);
  const [state,setState]=useState<State|null>(null);
  const [pending,setPending]=useState(true);
  const [message,setMessage]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    async function read(){
      try {
        const res=await fetch(url,{cache:"no-store",redirect:"error",signal:controller.signal});
        if(!res.ok) throw new Error(res.status===404?"Report not found.":"Could not check the order. Try refreshing.");
        const result=await res.json();
        if(!Object.hasOwn(labels,result.state)) throw new Error("Order status is unavailable.");
        if(!controller.signal.aborted) setState(result.state as State);
      }catch(e){
        if(!controller.signal.aborted) {setState(null); setMessage(e instanceof Error?e.message:"Could not check the order.");}
      }finally{
        if(!controller.signal.aborted) setPending(false);
      }
    }
    void read();
    return ()=>controller.abort();
  },[url,version]);
  return <section className="space-y-3 rounded-lg border p-5">
    <p aria-live="polite">{pending?"Checking order…":message||(state?labels[state]:"Order status unavailable.")}</p>
    {state==="completed"&&!pending&&<div className="flex flex-wrap gap-4">
      <a className="underline" href={url+"&file=pdf"}>Download report (PDF)</a>
      <a className="underline" href={url+"&file=png"}>Download Chinese address card (PNG)</a>
    </div>}
    <button type="button" disabled={pending} className="rounded border px-3 py-2" onClick={()=>{setPending(true);setMessage("");refresh(v=>v+1);}}>Refresh status</button>
  </section>;
}
