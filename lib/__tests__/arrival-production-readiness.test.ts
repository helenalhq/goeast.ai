import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { ARRIVAL_LIVE_PRODUCT } from "../arrival-live-release";
import { arrivalBuyer, arrivalFiveCityVisible, arrivalOperator, arrivalWebhook } from "../arrival-orders-runtime";
const mock=vi.hoisted(()=>({calls:[] as string[]}));
vi.mock("pg",()=>({Pool:class {on(){} async connect(){return {
  query:async (q:string)=>{mock.calls.push(q);return {rows:[]};},release:()=>undefined
};}}}));
vi.mock("../supabase/server",()=>({createClient:vi.fn()}));
const origin="https://www.goeast.ai";
const token="temporary-operator-test-token-only";
const secret="synthetic-creem-secret-for-test-only";
const project="vdmpcrgpvjeuozbalbpt";
const readiness=(header="Bearer "+token,host=origin)=>new Request(host+"/api/arrival-orders/operator?view=readiness",{headers:{authorization:header}});

beforeEach(()=>{
  mock.calls.length=0;
  for(const [key,value] of Object.entries({
    VERCEL_ENV:"production",ARRIVAL_ORDERS_MODE:"live",ARRIVAL_ORDERS_ORIGIN:origin,
    ARRIVAL_ORDERS_PRODUCT:ARRIVAL_LIVE_PRODUCT,ARRIVAL_ORDERS_CREEM_KEY:"creem_local_live_fixture",
    ARRIVAL_ORDERS_CREEM_SIGNING_SECRET:secret,ARRIVAL_ORDERS_OPERATOR_ID:"a3797201-764b-4fae-902e-0267d22cd96c",
    ARRIVAL_ORDERS_OPERATOR_TOKEN:token,ARRIVAL_ORDERS_DB_PROJECT:project,ARRIVAL_ORDERS_LIVE_APPROVED:"yes",
    ARRIVAL_ORDERS_LIVE_INTAKE:"no",ARRIVAL_ORDERS_LIVE_NOTICES:"disabled",
    ARRIVAL_ORDERS_DB_URL:"postgresql://goeast_arrival_orders_runtime."+project+":fake@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres"
  }))vi.stubEnv(key,value);
});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});

it("reports only a fixed validation code to the authenticated canonical production operator",async()=>{
  vi.stubEnv("ARRIVAL_ORDERS_DB_URL","bad-dsn-value");
  expect((await arrivalOperator(readiness("wrong"))).status).toBe(404);
  expect((await arrivalOperator(readiness(undefined,"https://foreign.example"))).status).toBe(404);
  const result=await arrivalOperator(readiness());
  expect(result.status).toBe(503);
  expect(await result.json()).toEqual({ready:false,reason:"database_url_unparseable"});
  expect(mock.calls).toHaveLength(0);
});
it("distinguishes safe connection fields without returning their values",async()=>{
  const key="ARRIVAL_ORDERS_DB_URL";
  const dsn=process.env[key]!;
  for(const [value,reason] of [
    [dsn.replace(":6543",":5432"),"database_port"],
    [dsn.replace("goeast_arrival_orders_runtime","postgres"),"database_role"],
    [dsn+"?sslmode=require","database_options"],
    [dsn.replace(":fake@", "@"),"database_password_missing"],
  ]){
    vi.stubEnv(key,value);
    const result=await arrivalOperator(readiness());
    expect(result.status).toBe(503);
    expect(await result.json()).toEqual({ready:false,reason});
  }
});
it("checks the configured production connection and exact Creem product without creating a checkout",async()=>{
  const f=vi.fn(async()=>Response.json({id:ARRIVAL_LIVE_PRODUCT,mode:"prod",status:"active",billing_type:"onetime",price:1290,currency:"USD"}));
  vi.stubGlobal("fetch",f);
  const result=await arrivalOperator(readiness());
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({ready:true,database:true,creemProduct:true,notificationsConfigured:false,intakeOpen:false});
  expect(f).toHaveBeenCalledTimes(1);
  expect(f).toHaveBeenCalledWith("https://api.creem.io/v1/products?product_id="+ARRIVAL_LIVE_PRODUCT,expect.objectContaining({method:"GET"}));
});
it.each(["refund.created","dispute.created"])("accepts signed Creem prod %s, never test events",async(eventType)=>{
  const send=async(mode:string)=>{
    const raw=JSON.stringify({id:"evt_fictional",eventType,object:{mode,transaction:{mode,id:"tran_fictional"}}});
    return arrivalWebhook(new Request(origin+"/api/arrival-orders/webhook",{method:"POST",body:raw,
      headers:{"creem-signature":createHmac("sha256",secret).update(raw).digest("hex")}}));
  };
  expect(await (await send("test")).json()).toEqual({ignored:true});
  expect(mock.calls).toHaveLength(0);
  expect(await (await send("prod")).json()).toEqual({received:true});
  expect(mock.calls.some(q=>q.includes("INSERT INTO arrival_orders.blocks"))).toBe(true);
});

it("routes a signed Creem prod checkout to the exact order lookup; foreign mode cannot touch the database",async()=>{
  const send=async(mode:string)=>{
    const raw=JSON.stringify({id:"evt_fictional",eventType:"checkout.completed",object:{mode,
      id:"ch_fictional",product:ARRIVAL_LIVE_PRODUCT,metadata:{offer_id:"shanghai_arrival_check",order_id:"a3797201-764b-4fae-902e-0267d22cd96d"}
    }});
    return arrivalWebhook(new Request(origin+"/api/arrival-orders/webhook",{method:"POST",body:raw,
      headers:{"creem-signature":createHmac("sha256",secret).update(raw).digest("hex")}}));
  };
  expect(await (await send("sandbox")).json()).toEqual({ignored:true});
  expect(mock.calls).toHaveLength(0);
  expect(await (await send("prod")).json()).toEqual({ignored:true});
  expect(mock.calls.some(q=>q.includes("SELECT * FROM arrival_orders.orders WHERE id="))).toBe(true);
});

it("allows a fixed internal mail probe only for the authenticated operator while live intake is closed",async()=>{
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_NOTICE_PROBE_UNTIL",new Date(Date.now()+60_000).toISOString());
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_NOTICES","enabled");
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_RESEND_KEY","re_synthetic");
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_NOTICE_TO","owner@example.test");
  const fetcher=vi.fn<(url:string,request:RequestInit)=>Promise<Response>>(async()=>Response.json({id:"a3797201-764b-4fae-902e-0267d22cd96f"}));
  vi.stubGlobal("fetch",fetcher);
  const send=(authHeader:string,extra:object={})=>arrivalOperator(new Request(origin+"/api/arrival-orders/operator",{
    method:"POST",headers:{authorization:authHeader,"content-type":"application/json"},
    body:JSON.stringify({action:"probeNotice",...extra}),
  }));
  expect((await send("wrong")).status).toBe(404);
  expect((await send("Bearer "+token,{to:"customer@example.test"})).status).toBe(404);
  expect(await (await send("Bearer "+token)).json()).toEqual({accepted:true});
  expect(fetcher).toHaveBeenCalledTimes(1);
  const [url,request]=fetcher.mock.calls[0];
  expect(url).toBe("https://api.resend.com/emails");
  expect(JSON.parse(String(request.body))).toEqual(expect.objectContaining({from:"goeast@chinamed.cc",
    to:["owner@example.test"],subject:"[GoEast Arrival Orders] Internal notification check"}));
  expect(new Headers(request.headers).get("Idempotency-Key")).toMatch(/^arrival-orders-live-smoke-\d{4}-\d{2}-\d{2}$/);
  expect(mock.calls).toHaveLength(0);
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_INTAKE","yes");
  expect((await send("Bearer "+token)).status).toBe(404);
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("blocks the retired live checkout probe even if the old probe settings remain", async () => {
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_CHECKOUT_PROBE_ID","a3797201-764b-4fae-902e-0267d22cd96f");
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_CHECKOUT_PROBE_UNTIL",new Date(Date.now()+120_000).toISOString());
  const fetcher=vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const result=await arrivalOperator(new Request(origin+"/api/arrival-orders/operator",{
    method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},
    body:JSON.stringify({action:"probeCheckout"}),
  }));
  expect(result.status).toBe(404);
  expect(fetcher).not.toHaveBeenCalled();
  expect(mock.calls).toHaveLength(0);
});

it("keeps five-city discovery available, blocks old live order and checkout submissions, and keeps old order reads", async () => {
  vi.stubEnv("ARRIVAL_ORDERS_FIVE_CITY","no");
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_INTAKE","yes");
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_NOTICES","enabled");
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_RESEND_KEY","re_synthetic");
  vi.stubEnv("ARRIVAL_ORDERS_LIVE_NOTICE_TO","owner@example.test");
  const {createClient}=await import("../supabase/server");
  vi.mocked(createClient).mockResolvedValueOnce({
    auth:{getUser:async()=>({data:{user:{id:"a3797201-764b-4fae-902e-0267d22cd96c"}}})},
  } as unknown as Awaited<ReturnType<typeof createClient>>);
  const fetcher=vi.fn();
  vi.stubGlobal("fetch",fetcher);
  const endpoint=origin+"/api/arrival-orders/orders";
  for(const suffix of ["","?action=checkout"]){
    expect((await arrivalBuyer(new Request(endpoint+suffix,{method:"POST",headers:{origin,"content-type":"application/json"},body:"{}"}))).status).toBe(503);
  }
  expect(fetcher).not.toHaveBeenCalled();
  expect(mock.calls).toHaveLength(0);
  expect(arrivalFiveCityVisible()).toBe(true);
  expect((await arrivalBuyer(new Request(endpoint))).status).toBe(200);
  expect(mock.calls.some(q=>q.includes("FROM arrival_orders.orders"))).toBe(true);
});
