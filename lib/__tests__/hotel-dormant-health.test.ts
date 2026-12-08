import {afterEach,expect,test,vi} from "vitest";
const h=vi.hoisted(()=>({pool:vi.fn(),query:vi.fn(),live:vi.fn(),preview:vi.fn(),buyer:vi.fn()}));
vi.mock("@/lib/hotel-preview-db",()=>({hotelDormantHealthDb:h.pool,hotelLiveDb:h.live,hotelPreviewDb:h.preview}));
vi.mock("@/lib/supabase/server",()=>({createClient:h.buyer}));
import {GET,POST} from "../../app/api/travel-cards/hotel/route";
const endpoint="https://www.goeast.ai/api/travel-cards/hotel";
const token="synthetic_hotel_operator_token_0123456789";
const bare={
 VERCEL_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co",
 HOTEL_LIVE_ENABLED:"no",HOTEL_LIVE_INTAKE:"no",HOTEL_LIVE_OPS_READY:"no",
 HOTEL_LIVE_OPERATOR_TOKEN:token,HOTEL_LIVE_CREEM_PRODUCT:"",HOTEL_LIVE_CREEM_KEY:""
};
const req=(tail="",bearer=token,base=endpoint)=>new Request(base+tail,{headers:{authorization:"Bearer "+bearer}});
function setup(){
 for(const [k,v] of Object.entries(bare))vi.stubEnv(k,v);
 h.pool.mockReturnValue({query:h.query});
 h.query.mockResolvedValue({rows:[{paidOutstanding:0,oldestPaidAt:null,missingNotice:0,blockedPayments:0}]});
}
afterEach(()=>{vi.unstubAllEnvs();vi.resetAllMocks();});
test("authenticated dormant production health is independently ready without a Creem product", async()=>{
 setup();
 const response=await GET(req("?view=health"));
 expect(response.status).toBe(200);
 expect(response.headers.get("cache-control")).toContain("no-store");
 expect(await response.json()).toMatchObject({paidOutstanding:0,missingNotice:0,blockedPayments:0});
 expect(h.query).toHaveBeenCalledTimes(1);
 expect(h.buyer).not.toHaveBeenCalled();
 expect(h.live).not.toHaveBeenCalled();
});
test("dormant health cannot use another host, accept bad credentials, or reach payouts, queue, or writes",async()=>{
 setup();
 for(const request of [
  req("?view=health","wrong"),req("?view=health",token,"https://goeast.ai/api/travel-cards/hotel"),
  req("?view=health&view=health"),req("?view=queue"),req("?view=operator"),req("?view=pdf"),req("")
 ])expect((await GET(request)).status).toBe(404);
 for(const action of ["checkout","submit","publish","claim"]){
  const response=await POST(new Request(endpoint,{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify({action})}));
  expect(response.status).toBe(404);
 }
 expect(h.pool).not.toHaveBeenCalled();
 expect(h.query).not.toHaveBeenCalled();
});
test("dormant production health is not enabled by half-configured or preview payment flags",async()=>{
 setup();vi.stubEnv("HOTEL_LIVE_INTAKE","yes");
 expect((await GET(req("?view=health"))).status).toBe(404);
 vi.stubEnv("HOTEL_LIVE_INTAKE","no");vi.stubEnv("VERCEL_ENV","preview");
 expect((await GET(req("?view=health"))).status).toBe(404);
 expect(h.pool).not.toHaveBeenCalled();
});

test("dormant exception counts only answer authenticated requests and never open intake", async()=>{
 setup();
 h.query.mockResolvedValue({rows:[{unresolvedPayments:0,missingExceptionNotices:0}]});
 expect((await GET(req("?view=payment-health","bad"))).status).toBe(404);
 const response=await GET(req("?view=payment-health"));
 expect(response.status).toBe(200);
 expect(await response.json()).toEqual({unresolvedPayments:0,missingExceptionNotices:0});
 expect(h.query).toHaveBeenCalledTimes(1);
 expect(h.buyer).not.toHaveBeenCalled();
 expect(h.live).not.toHaveBeenCalled();
});
