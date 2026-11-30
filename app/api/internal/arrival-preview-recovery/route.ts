import { handlePreviewRecovery } from "@/lib/arrival-auto-recovery.mjs";
import { ARRIVAL_AUTO_PREVIEW_ORIGIN } from "@/lib/arrival-auto-preview-http.mjs";
import { recoverVercelArrivalQA } from "@/lib/arrival-auto-vercel-worker";

export const runtime="nodejs";
export const maxDuration=45;
export const POST=(request:Request)=>handlePreviewRecovery(request,{
  env:process.env,run:(token)=>recoverVercelArrivalQA(ARRIVAL_AUTO_PREVIEW_ORIGIN,token),
});
