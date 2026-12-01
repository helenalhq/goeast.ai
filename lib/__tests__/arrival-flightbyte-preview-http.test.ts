import {expect,it,vi} from "vitest";
import {flightBytePreviewProbe} from "../arrival-flightbyte-preview-http.mjs";
const origin="https://preview.goeast.ai";
const env={VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",
  ARRIVAL_ORDERS_ORIGIN:origin,ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE:"yes"};
const req=(patch:RequestInit={},query="sample=pvg&date=2026-12-02")=>new Request(origin+"/api/arrival-orders/automatic?"+query,{
  method:"POST",headers:{origin},...patch});
const now=new Date("2026-12-01T08:00:00Z");
const deps={env,buyer:async()=>"qa",allowedBuyer:"qa",now:()=>now,
  lookup:vi.fn(async()=>({kind:"hold",reason:"terminal_missing"}))};
it("cannot reach the vendor from other envs, origins, users or malformed requests",async()=>{
  for(const [request,settings] of [
    [req(),{...deps,env:{...env,VERCEL_ENV:"production"}}],
    [req(),{...deps,buyer:async()=>"another"}],
    [req({headers:{origin:"https://elsewhere.example"}}),deps],
    [req({},"sample=pvg&sample=pkx&date=2026-12-02"),deps],
    [req({},"sample=pvg&date=2026-12-20"),deps],
  ] as const) expect([400,401,403,404]).toContain((await flightBytePreviewProbe(request,settings)).status);
  expect(deps.lookup).not.toHaveBeenCalled();
});
it("is QA-only and returns held without creating checkout or exposing the vendor payload",async()=>{
  const r=await flightBytePreviewProbe(req({},"sample=pkx&date=2026-12-02"),deps);
  expect(r.headers.get("cache-control")).toBe("private, no-store");
  expect(await r.json()).toEqual({flight:"SQ810",airport:"PKX",date:"2026-12-02",state:"hold",reason:"terminal_missing"});
  expect(deps.lookup).toHaveBeenCalledWith({flight:"SQ810",airport:"PKX",arrivalDate:"2026-12-02"});
});
it("offers native browser POST forms only to the signed-in Preview QA buyer",async()=>{
  const {flightBytePreviewConsole}=await import("../arrival-flightbyte-preview-http.mjs");
  const request=new Request(origin+"/api/arrival-orders/automatic?flightbyteQA=1");
  const valid=await flightBytePreviewConsole(request,deps);
  expect(valid.status).toBe(200);
  expect(valid.headers.get("cache-control")).toBe("private, no-store");
  expect(valid.headers.get("referrer-policy")).toBe("same-origin");
  expect(valid.headers.get("content-security-policy")).toContain("form-action 'self'");
  const html=await valid.text();
  expect(html).toContain('method="post" action="?sample=pvg&amp;date=2026-12-02"');
  expect(html).toContain('method="post" action="?sample=pkx&amp;date=2026-12-02"');
  expect((await flightBytePreviewConsole(request,{...deps,buyer:async()=>null})).status).toBe(404);
  expect((await flightBytePreviewConsole(request,{...deps,env:{...env,VERCEL_ENV:"production"}})).status).toBe(404);
  expect((await flightBytePreviewConsole(request,{...deps,env:{...env,ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE:"no"}})).status).toBe(404);
  expect((await flightBytePreviewConsole(new Request("https://goeast.ai/api/arrival-orders/automatic?flightbyteQA=1"),deps)).status).toBe(404);
});

it("shows the source of the PKX main terminal separately from the live flight result",async()=>{
  const result=await flightBytePreviewProbe(req({},"sample=pkx&date=2026-12-02"),{...deps,
    lookup:async()=>({kind:"verified",flight:{kind:"date_specific",flight:"SQ810",operatingFlight:"SQ810",origin:"SIN",
      airport:"PKX",date:"2026-12-02",localTime:"22:00",terminal:"Main terminal",status:"estimated",
      source:{checkedAt:now.toISOString()},terminalEvidence:{kind:"airport_topology",name:"CAAC",
        url:"https://www.caac.gov.cn/English/News/202305/t20230515_219345.html",reviewThrough:"2026-12-31"}}})});
  expect(await result.json()).toMatchObject({state:"flight_verified",terminal:"Main terminal",
    terminalEvidence:{kind:"airport_topology",name:"CAAC"}});
});
