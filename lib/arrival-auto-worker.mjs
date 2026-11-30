// One bounded Preview job. A failed renderer leaves recovery to the durable lease;
// only a successful fenced publish inserts the pending notice.
export async function runArrivalPreviewJob({jobs,render,clock=()=>new Date()}){
  if(process.env.VERCEL_ENV==="production") throw new Error("Arrival rehearsal does not run on production");
  const start=clock();
  await jobs.expire(start);
  const claim=await jobs.claim(start);
  if(!claim) return "idle";
  let files;
  try{
    files=await render(claim.orderId);
  }catch{
    return "retry_pending";
  }
  return await jobs.complete(claim,clock(),files)?"completed":"not_published";
}
