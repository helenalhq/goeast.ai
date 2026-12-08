import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../../app/api/webhooks/creem-arrival-test/route";

const formal=vi.hoisted(()=>vi.fn());
const hotel=vi.hoisted(()=>vi.fn());
vi.mock("@/lib/hotel-payment-runtime",()=>({acceptSignedHotelCheckout:hotel,hotelPaymentConfigured:()=>false,recordSignedHotelBlock:vi.fn()}));
vi.mock("@/lib/arrival-orders-runtime",()=>({arrivalWebhook:formal}));
const secret="arrival-qa-unit-only";
const payload={eventType:"checkout.completed",object:{mode:"test",product:{id:"prod_6mUIh9LkfcmjyuSLmfByO"},metadata:{offer_id:"shanghai_arrival_qa"}}};
const origin="https://preview.goeast.ai/api/webhooks/creem-arrival-test";
const target="https://go-east-ready-pclius-projects-c305da2a.vercel.app";
function setup(){
  vi.stubEnv("VERCEL_ENV","preview");vi.stubEnv("ARRIVAL_TEST_RELAY_TARGET",target);
  vi.stubEnv("ARRIVAL_CREEM_TEST_WEBHOOK_SECRET",secret);
}
function req({url=origin,body=JSON.stringify(payload),sig=createHmac("sha256",secret).update(body).digest("hex")}={}){
  return new Request(url,{method:"POST",headers:{"creem-signature":sig,"x-vercel-oidc-token":"platform-identity","content-type":"application/json"},body});
}
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.clearAllMocks();});
describe("isolated Creem Arrival Test relay",()=>{
  it("rejects off-host, non-preview, and unsigned POSTs without network access",async()=>{
    setup();const upstream=vi.fn();vi.stubGlobal("fetch",upstream);
    expect((await POST(req({url:origin.replace("preview.","www.")}))).status).toBe(404);
    expect((await POST(req({sig:"bad"}))).status).toBe(401);
    vi.stubEnv("VERCEL_ENV","production");
    expect((await POST(req())).status).toBe(404);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("ignores other products and forwards the signed original body to one fixed path",async()=>{
    setup();const upstream=vi.fn().mockResolvedValue(new Response('{"result":"paid"}',{status:200}));vi.stubGlobal("fetch",upstream);
    const body=JSON.stringify(payload);
    expect((await POST(req({body:body.replace("shanghai_arrival_qa","decision_once")}))).status).toBe(200);
    expect(upstream).not.toHaveBeenCalled();
    const res=await POST(req({body}));
    expect(res.status).toBe(200);
    expect(upstream).toHaveBeenCalledWith(target+"/api/arrival-test/webhook",expect.objectContaining({body,method:"POST",redirect:"error",headers:expect.objectContaining({"x-vercel-trusted-oidc-idp-token":"platform-identity"})}));
  });
  it("delivers only the signed formal Test checkout locally, without disturbing legacy routing",async()=>{
    setup(); const upstream=vi.fn();vi.stubGlobal("fetch",upstream);
    const body=JSON.stringify(payload).replace("shanghai_arrival_qa","shanghai_arrival_check");
    vi.stubEnv("ARRIVAL_ORDERS_MODE","off");
    expect((await POST(req({body}))).status).toBe(503);
    expect(formal).not.toHaveBeenCalled();
    vi.stubEnv("ARRIVAL_ORDERS_MODE","test");
    formal.mockImplementation(async(request:Request)=>{
      expect(await request.text()).toBe(body);
      return Response.json({received:true});
    });
    expect((await POST(req({body}))).status).toBe(200);
    expect(formal).toHaveBeenCalledTimes(1);
    expect(upstream).not.toHaveBeenCalled();
  });
  it.each(["refund.created","dispute.created"])("relays a signed Test %s without checkout-only fields",async eventType=>{
    setup(); vi.stubEnv("ARRIVAL_ORDERS_MODE","test");
    const upstream=vi.fn();vi.stubGlobal("fetch",upstream);
    const body=JSON.stringify({id:"evt_qa",eventType,object:{transaction:{id:"tran_qa"}}});
    formal.mockImplementation(async(request:Request)=>{
      expect(await request.text()).toBe(body);
      return Response.json({received:true});
    });
    expect((await POST(req({body}))).status).toBe(200);
    expect(formal).toHaveBeenCalledTimes(1);
    const live=JSON.stringify({id:"evt_bad",eventType,object:{mode:"live",transaction:{id:"tran_qa",mode:"live"}}});
    expect(await (await POST(req({body:live}))).json()).toEqual({ignored:true});
    expect((await POST(req({body,sig:"0".repeat(64)}))).status).toBe(401);
    expect(formal).toHaveBeenCalledTimes(1);
    expect(upstream).not.toHaveBeenCalled();
  });
  it("routes only signed matching test hotel events without touching the Arrival handler",async()=>{
    setup();
    const object={id:"ch_abc",mode:"test",product:"prod_6MOYGOGV5LieGjAxTNG2PL",metadata:{offer_id:"hotel_decision_card_v1",order_id:"b538d751-dd7d-484f-a4ac-a4e8e4ea4a7b"}};
    const body=JSON.stringify({eventType:"checkout.completed",object});
    expect((await POST(req({body,sig:"0".repeat(64)}))).status).toBe(401);
    expect((await POST(req({body:JSON.stringify({eventType:"checkout.completed",object:{...object,mode:"prod"}})}))).status).toBe(200);
    expect(hotel).not.toHaveBeenCalled();
    expect((await POST(req({body}))).status).toBe(200);
    expect(hotel).toHaveBeenCalledExactlyOnceWith(object);
    expect(formal).not.toHaveBeenCalled();
  });
  it("is retryable when its fixed upstream is unavailable",async()=>{
    setup();vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response("restricted",{status:403})));
    expect((await POST(req())).status).toBe(503);
  });
});
