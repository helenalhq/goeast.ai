import { describe, expect, it } from "vitest";
import { holdPreviewPaymentCallback } from "../arrival-preview-callback-rehearsal.mjs";

const id = "95ae54cd-6ca6-44fb-9fe9-c820d8e57e9a";
const buyer = "301c9d27-bf1a-4d2c-b443-71487f5a7331";
const now = Date.parse("2026-12-02T01:30:00Z");
const origin = "https://preview.goeast.ai";
const product = "prod_6mUIh9LkfcmjyuSLmfByO";
const cfg = {mode:"test",origin,product,testBuyer:buyer};
const row = {id,owner_id:buyer,product,state:"quoted",checkout_id:"ch_TestOnly",
  trip:{airport:"PKX",flight:"ZZ0004",hotel:"GOEAST INTERNAL QA - NOT A CUSTOMER"},
  verified:{terminal:"Main terminal"}};
const url = new URL(origin+"/api/webhooks/creem-arrival-test");
const env = {VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:origin,
  ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes",
  ARRIVAL_PREVIEW_CALLBACK_REHEARSAL:id+"@2026-12-02T01:29:00Z@2026-12-02T01:45:00Z"};
const check = (change: Record<string,unknown>={}) => holdPreviewPaymentCallback({cfg,row,url,env,now,checkoutId:"ch_TestOnly",...change});
describe("single-order Preview callback rehearsal",()=>{
  it("defers only an exact bound synthetic Test checkout when explicitly armed",()=>{
    expect(check()).toBe(true);
    expect(check({row:{...row,id:"95ae54cd-6ca6-44fb-9fe9-c820d8e57e9b"}})).toBe(false);
    expect(check({checkoutId:"ch_OtherOrder"})).toBe(false);
    expect(check({row:{...row,state:"paid"}})).toBe(false);
    expect(check({row:{...row,owner_id:id}})).toBe(false);
    expect(check({row:{...row,trip:{...row.trip,hotel:"Real Hotel"}}})).toBe(false);
    expect(check({row:{...row,product:"prod_Another"}})).toBe(false);
  });
  it("has no effect for prod, other previews, other paths, or a missing or expired cutoff",()=>{
    expect(check({env:{...env,VERCEL_ENV:"production"}})).toBe(false);
    expect(check({env:{...env,ARRIVAL_ORDERS_DB_PROJECT:"not-the-preview-project"}})).toBe(false);
    expect(check({env:{...env,ARRIVAL_PREVIEW_CALLBACK_REHEARSAL:undefined}})).toBe(false);
    expect(check({env:{...env,ARRIVAL_PREVIEW_CALLBACK_REHEARSAL:id+"@2026-12-02T01:29:00Z@2026-12-02T02:45:00Z"}})).toBe(false);
    expect(check({now:Date.parse("2026-12-02T01:45:00Z")})).toBe(false);
    expect(check({now:Date.parse("2026-12-02T01:28:00Z")})).toBe(false);
    expect(check({env:{...env,ARRIVAL_PREVIEW_CALLBACK_REHEARSAL:id+"@2026-12-02T01:00:00Z@2026-12-02T01:45:00Z"}})).toBe(false);
    expect(check({url:new URL(origin+"/api/arrival-orders/webhook")})).toBe(false);
    expect(check({url:new URL(url.href+"?test=1")})).toBe(false);
    expect(check({cfg:{...cfg,mode:"live"}})).toBe(false);
  });
});
