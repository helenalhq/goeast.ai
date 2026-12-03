import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, it } from "vitest";
import { claimArrivalQuoteDraft, createArrivalQuoteDraft } from "../arrival-quote-envelope.mjs";

const db=new PGlite();
const owner="00000000-0000-4000-8000-000000000002", other="00000000-0000-4000-8000-000000000003";
const id="00000000-0000-4000-8000-000000000001";
const evidence={airport:"CAN",terminal:"T2",routeId:"can-t2",branch:"guhgh",registryVersion:"ground-1"};
const claim=async (quoteId:string,buyer:string,expiry:string)=>{
  const result=await db.query<{accepted:boolean}>("select arrival_auto_preview.claim_draft_quote($1,$2,clock_timestamp()+$3::interval,$4::jsonb) as accepted",[quoteId,buyer,expiry,JSON.stringify(evidence)]);
  return result.rows[0].accepted;
};
beforeAll(async()=>{
  await db.exec("create schema arrival_auto_preview; create role goeast_arrival_orders_runtime; create role authenticated; create role anon; create role service_role; grant usage on schema arrival_auto_preview to goeast_arrival_orders_runtime, authenticated;");
  await db.exec("create role goeast_arrival_preview_worker;");
  await db.exec(readFileSync("supabase/arrival-autodelivery-preview/flightbyte-quota.sql","utf8"));
  await db.exec(readFileSync("supabase/arrival-autodelivery-preview/draft-quote-claim.sql","utf8"));
},15000);
afterAll(async()=>{await db.close();});
it("rejects ordinary database roles and keeps the audit evidence private",async()=>{
  await db.exec("set role authenticated");
  await expect(claim(id,owner,"2 minutes")).rejects.toThrow(/permission denied/);
  await db.exec("reset role; set role goeast_arrival_orders_runtime");
  await expect(db.exec("select * from arrival_auto_preview.draft_quote_claims")).rejects.toThrow(/permission denied/);
  await db.exec("reset role");
});
it("uses database time, requires a matching authenticated session and atomically records the exact route once",async()=>{
  await db.exec("set role goeast_arrival_orders_runtime");
  expect(await claim(id,owner,"2 minutes")).toBe(false);
  await db.query("select set_config('arrival_auto_preview.owner',$1,false)",[owner]);
  expect(await claim(id,other,"2 minutes")).toBe(false);
  expect(await claim(id,owner,"-1 seconds")).toBe(false);
  expect(await claim(id,owner,"10 minutes")).toBe(false);
  const attempts=await Promise.all([claim(id,owner,"2 minutes"),claim(id,owner,"2 minutes")]);
  expect(attempts.filter(Boolean)).toHaveLength(1);
  await db.exec("reset role");
  expect((await db.query("select buyer_id,evidence from arrival_auto_preview.draft_quote_claims")).rows).toEqual([{buyer_id:owner,evidence}]);
});

it("connects an independently verified trip to a durable claim without accepting browser evidence or creating payment",async()=>{
  const now=new Date(), localNow=+now+8*3600_000;
  const date=new Date(localNow+86400_000).toISOString().slice(0,10);
  const quotable={airport:"CAN",date,flight:"SQ850",hotel:"Crowne Plaza Guangzhou Huadu",preferences:[],termsAccepted:true};
  const ctx={buyerId:owner,quoteId:"00000000-0000-4000-8000-000000000004",trip:quotable,
    key:Buffer.alloc(32, 63),environment:"preview",offer:{id:"arrival-auto-v1",amount:1290,currency:"USD"},now,registryVersion:"ground-1"};
  const draft=createArrivalQuoteDraft({...ctx,eligibility:{capacity:"available",
    flight:{kind:"date_specific",...evidence,date,flight:quotable.flight,operatingFlight:quotable.flight,origin:"SIN",localTime:"12:10",status:"scheduled",
      source:{name:"Test Flight",url:"https://example.test/flight",checkedAt:now.toISOString()}},
    registry:{version:ctx.registryVersion,entries:[{...evidence,aliases:[quotable.hotel],cnAddress:"广东省广州市花都区迎宾大道189号",
      exitFrom:"12:30",exitBefore:"21:30",reviewedAt:now.toISOString(),validFrom:date,validUntil:date,
      expiresAt:new Date(+now+3*86400_000).toISOString(),hotelUrl:"https://example.test/hotel",evidenceUrl:"https://example.test/ground"}]}}});
  expect(draft).not.toBeNull();
  await db.exec("set role goeast_arrival_orders_runtime");
  await db.query("select set_config('arrival_auto_preview.owner',$1,false)",[owner]);
  const store=async (q:{quoteId:string;buyerId:string;expiresAt:string;evidence:object})=>{
    const result=await db.query<{accepted:boolean}>("select arrival_auto_preview.claim_draft_quote($1,$2,$3,$4::jsonb) as accepted",
      [q.quoteId,q.buyerId,q.expiresAt,JSON.stringify(q.evidence)]);
    return result.rows[0].accepted;
  };
  const req={...ctx,token:draft?.token,claim:store};
  expect(await claimArrivalQuoteDraft({...req,trip:{...quotable,hotel:"Different Hotel"}})).toBeNull();
  expect(await claimArrivalQuoteDraft(req)).toMatchObject({checkoutAllowed:false,evidence:{terminal:"T2",branch:"guhgh",routeId:"can-t2"}});
  expect(await claimArrivalQuoteDraft(req)).toBeNull();
  await db.exec("reset role");
  const result=await db.query("select evidence->>'cnAddress' as address from arrival_auto_preview.draft_quote_claims where quote_id=$1",[ctx.quoteId]);
  expect(result.rows).toEqual([{address:"广东省广州市花都区迎宾大道189号"}]);
});
it("reopens only the recent exact buyer receipt, including after the quote expires",async()=>{
  await db.exec(readFileSync("supabase/arrival-autodelivery-preview/draft-quote-receipt.sql","utf8"));
  await db.exec("update arrival_auto_preview.draft_quote_claims set claimed_at=now()-interval '2 minutes',expires_at=now()-interval '1 minute' where quote_id='00000000-0000-4000-8000-000000000001'");
  const read=(buyer:string,quote:string|null)=>db.query("select quote_id from arrival_auto_preview.read_draft_quote_receipt($1,$2)",[buyer,quote]);
  await db.exec("set role authenticated");
  await expect(read(owner,id)).rejects.toThrow(/permission denied/);
  await db.exec("reset role; set role goeast_arrival_orders_runtime");
  await db.query("select set_config('arrival_auto_preview.owner',$1,false)",[other]);
  expect((await read(owner,id)).rows).toEqual([]);
  expect((await read(other,id)).rows).toEqual([]);
  await db.query("select set_config('arrival_auto_preview.owner',$1,false)",[owner]);
  expect((await read(owner,id)).rows).toEqual([{quote_id:id}]);
  expect((await read(owner,null)).rows).toHaveLength(1);
  expect((await read(owner,other)).rows).toEqual([]);
  await db.exec("reset role; update arrival_auto_preview.draft_quote_claims set claimed_at=now()-interval '25 hours' where quote_id='00000000-0000-4000-8000-000000000001'; set role goeast_arrival_orders_runtime");
  expect((await read(owner,id)).rows).toEqual([]);
  await db.exec("reset role");
});
