import {createHmac} from "node:crypto";
import {afterEach,expect,test,vi} from "vitest";
const h=vi.hoisted(()=>({accept:vi.fn(),block:vi.fn()}));
vi.mock("@/lib/hotel-payment-runtime",()=>({acceptSignedHotelCheckout:h.accept,recordSignedHotelBlock:h.block}));
import {POST} from "../../app/api/travel-cards/hotel/webhook/route";
const url="https://www.goeast.ai/api/travel-cards/hotel/webhook";
const id="e0162178-3c9f-4c6e-81d5-364e184c9182";
const secret="local_test_only_signed_fixture_secret";
const sku="prod_hotelcandidate";
const env={VERCEL_ENV:"production",NEXT_PUBLIC_SUPABASE_URL:"https://vdmpcrgpvjeuozbalbpt.supabase.co",HOTEL_LIVE_ENABLED:"yes",HOTEL_LIVE_CREEM_KEY:"creem_fixture",HOTEL_LIVE_CREEM_PRODUCT:sku,HOTEL_LIVE_WEBHOOK_SECRET:secret,HOTEL_LIVE_NOTICE_FROM:"goeast@chinamed.cc",HOTEL_LIVE_NOTICE_TO:"operator@example.test",HOTEL_LIVE_RESEND_KEY:"re_fixture",HOTEL_LIVE_OPERATOR_TOKEN:"long_synthetic_operator_token_for_test"};
function sign(event:unknown,replace?:string,endpoint=url){
 const body=JSON.stringify(event);const sig=createHmac("sha256",secret).update(body).digest("hex");
 return new Request(endpoint,{method:"POST",headers:{"creem-signature":replace??sig,"content-type":"application/json"},body});
}
afterEach(()=>{vi.unstubAllEnvs();vi.resetAllMocks();});
test("live webhook verifies raw signature, own SKU and production mode; existing payment continues with intake paused",async()=>{
 for(const [k,v] of Object.entries(env))vi.stubEnv(k,v);
 vi.stubEnv("HOTEL_LIVE_INTAKE","no");
 h.accept.mockResolvedValue(true);
 const object={id:"ch_Testone",mode:"prod",product:sku,metadata:{hotel_environment:"live",offer_id:"hotel_decision_card_v1",order_id:id}};
 expect((await POST(sign({eventType:"checkout.completed",object},"0".repeat(64)))).status).toBe(401);
 expect((await POST(sign({eventType:"checkout.completed",object:{...object,product:"prod_wrong"}}))).status).toBe(200);
 expect((await POST(sign({eventType:"checkout.completed",object:{...object,mode:"test"}}))).status).toBe(200);
 expect(h.accept).not.toHaveBeenCalled();
 expect((await POST(sign({eventType:"checkout.completed",object}))).status).toBe(200);
 expect(h.accept).toHaveBeenCalledWith(object,"https://www.goeast.ai");
 h.accept.mockRejectedValueOnce(Error("temporary storage failure"));
 expect((await POST(sign({eventType:"checkout.completed",object}))).status).toBe(503);
 expect((await POST(sign({eventType:"refund.created",object:{mode:"prod",transaction:{mode:"prod",id:"tran_Testone"}}}))).status).toBe(200);
 expect(h.block).toHaveBeenCalledWith("tran_Testone","https://www.goeast.ai");
 h.block.mockClear();
 expect((await POST(sign({eventType:"refund.created",object:{mode:"test",transaction:{mode:"test",id:"tran_Testone"}}}))).status).toBe(200);
 expect(h.block).not.toHaveBeenCalled();
});

test("Creem can test real signing credentials before the product exists, without starting fulfillment",async()=>{
 for(const [k,v] of Object.entries(env))vi.stubEnv(k,v);
 for(const key of ["HOTEL_LIVE_ENABLED","HOTEL_LIVE_INTAKE","HOTEL_LIVE_OPS_READY"])vi.stubEnv(key,"no");
 vi.stubEnv("HOTEL_LIVE_CREEM_PRODUCT","");
 const simulated={id:"evt_Dashboardtest",eventType:"checkout.completed",object:{id:"ch_Dashboardtest",mode:"test",product:"prod_dashboardfixture"}};
 const probe=await POST(sign(simulated));
 expect(probe.status).toBe(200);
 expect(await probe.json()).toEqual({received:true,dryRun:true});
 expect((await POST(sign(simulated,"a".repeat(64)))).status).toBe(401);
 const unchanged={...simulated,object:{...simulated.object,mode:"prod",metadata:{offer_id:"hotel_decision_card_v1"}}};
 expect((await POST(sign(unchanged))).status).toBe(503);
 expect((await POST(sign(simulated,undefined,"https://preview.goeast.ai/api/travel-cards/hotel/webhook"))).status).toBe(404);
 vi.stubEnv("HOTEL_LIVE_INTAKE","yes");
 expect((await POST(sign(simulated))).status).toBe(404);
 expect(h.accept).not.toHaveBeenCalled();
 expect(h.block).not.toHaveBeenCalled();
});

test("a signed paid live checkout for our product without an order link is a visible error, not an ignored success",async()=>{
 for(const [k,v] of Object.entries(env))vi.stubEnv(k,v);
 const unbound={eventType:"checkout.completed",object:{id:"ch_Unboundhotel",mode:"prod",product:{id:sku},order:{status:"paid"}}};
 const response=await POST(sign(unbound));
 expect(response.status).toBe(503);
 expect(await response.json()).toEqual({error:"order binding missing"});
 expect(h.accept).not.toHaveBeenCalled();
});
