import { allowAutomaticPreview } from "./arrival-auto-preview-http.mjs";

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const mailbox=/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

/**
 * @param {{jobs:{claimCompletionNotice:(now:Date)=>Promise<any>,recordCompletionNotice:(claim:any,receipt:string|null,now:Date)=>Promise<boolean>},settings:any,env?:NodeJS.ProcessEnv,fetchImpl?:typeof fetch,clock?:()=>Date}} input
 */
export async function dispatchArrivalPreviewCompletion({jobs,...input}){
  return dispatch({...input,claimNotice:jobs.claimCompletionNotice.bind(jobs),recordNotice:jobs.recordCompletionNotice.bind(jobs),kind:"completion"});
}

/** @param {{jobs:{claimTimeoutNotice:(now:Date)=>Promise<any>,recordTimeoutNotice:(claim:any,receipt:string|null,now:Date)=>Promise<boolean>},settings:any,env?:NodeJS.ProcessEnv,fetchImpl?:typeof fetch,clock?:()=>Date}} input */
export async function dispatchArrivalPreviewTimeout({jobs,...input}){
  return dispatch({...input,claimNotice:jobs.claimTimeoutNotice.bind(jobs),recordNotice:jobs.recordTimeoutNotice.bind(jobs),kind:"timeout"});
}

async function dispatch({claimNotice,recordNotice,kind,settings,env=process.env,fetchImpl=fetch,clock=()=>new Date()}){
  if(process.env.VERCEL_ENV==="production"||!allowAutomaticPreview(env)||env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes"||
     settings?.mode!=="test"||!settings.key?.startsWith("re_")||!mailbox.test(settings.to)) return "disabled";
  const claim=await claimNotice(clock());
  if(!claim) return "idle";
  if(!uuid.test(claim.orderId)) throw Error("Invalid claimed QA order");
  const timeout=kind==="timeout";
  const subject=timeout?"[TEST] GoEast report delivery timed out":"[TEST] GoEast report is ready";
  const text=timeout?
    "Internal GoEast Preview alert. No customer charge; no buyer email was sent.\n"+
    "Test order: "+claim.orderId+"\nGeneration deadline (UTC): "+new Date(claim.deadline).toISOString()+"\n"+
    "No report is available. No refund was initiated. Follow the internal handoff before attempting a refund.":
    "GoEast Preview only. No customer charge. Sign in with the same test account to view your test report:\n"+
    new URL("/shanghai-arrival-check/order/automatic?id="+encodeURIComponent(claim.orderId),env.ARRIVAL_ORDERS_ORIGIN).href;
  let receipt=null;
  try{
    const response=await fetchImpl("https://api.resend.com/emails",{
      method:"POST",redirect:"error",signal:AbortSignal.timeout(4000),
      headers:{authorization:"Bearer "+settings.key,"content-type":"application/json",
        "Idempotency-Key":"goeast-arrival-preview-"+kind+"-"+claim.orderId},
      body:JSON.stringify({from:"goeast@chinamed.cc",to:[settings.to],subject,text}),
    });
    if(response.ok){
      const result=await response.json();
      if(uuid.test(result.id)) receipt=result.id;
    }
  }catch{/* Ambiguous outcome: repeat the same provider key, never a different one. */}
  const saved=await recordNotice(claim,receipt,clock());
  return saved?(receipt?"accepted":"retry_pending"):"not_recorded";
}
