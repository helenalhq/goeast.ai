import {allowAutomaticPreview,ARRIVAL_AUTO_PREVIEW_ORIGIN} from "./arrival-auto-preview-http.mjs";

const path="/api/internal/arrival-preview-recovery";
const json=(code,status)=>Response.json({status:code},{status,headers:{"cache-control":"no-store","x-robots-tag":"noindex, nofollow"}});
/** @param {Request} request @param {{env:NodeJS.ProcessEnv,run:(token:string)=>Promise<boolean>}} options */
export async function handlePreviewRecovery(request,{env,run}){
  const url=new URL(request.url);
  if(!allowAutomaticPreview(env)||env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes"||
      url.origin!==ARRIVAL_AUTO_PREVIEW_ORIGIN||url.pathname!==path||url.search||request.method!=="POST") return json("not_found",404);
  const token=/^Bearer ([a-f0-9]{64})$/.exec(request.headers.get("authorization")??"")?.[1];
  if(!token)return json("unauthorized",401);
  try{
    return await run(token)?json("checked",200):json("unauthorized",401);
  }catch{
    console.warn("[arrival-auto-preview] scheduled recovery could not run");
    return json("retry_later",503);
  }
}
