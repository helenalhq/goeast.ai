import {beforeEach,afterEach,expect,it,vi} from "vitest";
import {POST as pro} from "@/app/api/checkout/route";
import {POST as decision} from "@/app/api/decision-report/checkout/route";
const deps=vi.hoisted(()=>({provider:vi.fn(),auth:vi.fn(),db:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({createClient:deps.auth}));
vi.mock("@/lib/decision-live-api",()=>({liveCheckout:deps.provider}));
vi.mock("@/lib/decision-store",()=>({decisionOwner:deps.db}));
beforeEach(()=>{vi.clearAllMocks();vi.stubGlobal("fetch",deps.provider);vi.stubEnv("CREEM_API_KEY","creem_fixture");vi.stubEnv("CREEM_PRODUCT_ID","prod_fixture");vi.stubEnv("DECISION_REPORT_LIVE_CHECKOUT_ENABLED","true");});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals()});
it.each(["production","preview","development"])("rejects every old new-purchase POST before login, provider or DB in %s",async env=>{
 vi.stubEnv("VERCEL_ENV",env);
 for(const [fn,path] of [[pro,"/api/checkout"],[decision,"/api/decision-report/checkout"]] as const){
  for(const origin of ["https://www.goeast.ai","https://other.invalid"]){
   const res=await fn(new Request("https://www.goeast.ai"+path,{method:"POST",headers:{origin,"Content-Type":"application/json"},body:JSON.stringify({product_id:"prod_fixture",checkout_id:"ch_fake"})}));
   expect(res.status).toBe(410);expect(res.headers.get("cache-control")).toContain("no-store");expect(await res.json()).not.toHaveProperty("checkoutUrl");
  }
 }
 expect(deps.provider).not.toHaveBeenCalled();expect(deps.auth).not.toHaveBeenCalled();expect(deps.db).not.toHaveBeenCalled();
});
