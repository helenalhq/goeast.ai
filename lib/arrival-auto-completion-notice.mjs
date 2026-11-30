import { allowAutomaticPreview } from "./arrival-auto-preview-http.mjs";

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const mailbox=/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export async function dispatchArrivalPreviewCompletion({jobs,settings,env=process.env,fetchImpl=fetch,clock=()=>new Date()}){
  if(process.env.VERCEL_ENV==="production"||!allowAutomaticPreview(env)||env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes"||
     settings?.mode!=="test"||!settings.key.startsWith("re_")||!mailbox.test(settings.to)) return "disabled";
  const claim=await jobs.claimCompletionNotice(clock());
  if(!claim) return "idle";
  if(!uuid.test(claim.orderId)) throw Error("Invalid claimed QA order");
  let receipt=null;
  try{
    const response=await fetchImpl("https://api.resend.com/emails",{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(4000),
      headers:{authorization:"Bearer "+settings.key,"content-type":"application/json",
        "Idempotency-Key":"goeast-arrival-preview-completion-"+claim.orderId},
      body:JSON.stringify({from:"goeast@chinamed.cc",to:[settings.to],subject:"[TEST] GoEast report is ready",
        text:"GoEast Preview only. No customer charge. Sign in with the same test account to view your test report:\n"+
          new URL("/shanghai-arrival-check/order/automatic?id="+encodeURIComponent(claim.orderId),env.ARRIVAL_ORDERS_ORIGIN).href}),
    });
    if(response.ok){
      const result=await response.json();
      if(uuid.test(result.id)) receipt=result.id;
    }
  }catch{/* Ambiguous outcome: repeat the same provider key, never a different one. */}
  const saved=await jobs.recordCompletionNotice(claim,receipt,clock());
  return saved?(receipt?"accepted":"retry_pending"):"not_recorded";
}
