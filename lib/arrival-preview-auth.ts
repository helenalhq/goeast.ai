import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export const ARRIVAL_PREVIEW_ORIGIN="https://preview.goeast.ai";
export const ARRIVAL_PREVIEW_COOKIE="__Host-goeast-arrival-preview";
export const ARRIVAL_PREVIEW_EMAIL="arrival-qa@example.test";
const project="prmwojrejszfdmoqebxb";

export function arrivalPreviewAuthOptions(){
  const v=process.env;
  if(v.VERCEL_ENV!=="preview"||v.ARRIVAL_ORDERS_MODE!=="test"||v.ARRIVAL_ORDERS_ORIGIN!==ARRIVAL_PREVIEW_ORIGIN||
     v.ARRIVAL_ORDERS_DB_PROJECT!==project||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(v.ARRIVAL_ORDERS_TEST_SUPABASE_KEY??"")) return null;
  return {url:`https://${project}.supabase.co`,key:v.ARRIVAL_ORDERS_TEST_SUPABASE_KEY!};
}

export function arrivalPreviewRequest(req:Request,origin:string){
  return new URL(req.url).origin===origin&&(req.method!=="POST"||req.headers.get("origin")===origin);
}

export async function createArrivalPreviewClient(writable=false){
  const cfg=arrivalPreviewAuthOptions();
  if(!cfg) return null;
  const store=await cookies();
  const own=(name:string)=>name===ARRIVAL_PREVIEW_COOKIE||name.startsWith(ARRIVAL_PREVIEW_COOKIE+".");
  return createServerClient(cfg.url,cfg.key,{
    cookieOptions:{name:ARRIVAL_PREVIEW_COOKIE,path:"/",secure:true,httpOnly:true,sameSite:"lax"},
    cookies:{
      getAll:()=>store.getAll().filter(({name})=>own(name)),
      setAll(items){if(writable) for(const {name,value,options} of items) if(own(name)) store.set(name,value,options);},
    }
  });
}
