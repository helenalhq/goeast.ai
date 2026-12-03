import { expect, it, vi } from "vitest";
import { runPreviewDraftAction } from "../arrival-quote-preview-http.mjs";
const origin="https://preview.goeast.ai";
const buyer="00000000-0000-4000-8000-000000000002";
const key=Buffer.alloc(32,23).toString("base64url");
const env={VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:origin,
  ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE:"yes",
  ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT:"no",ARRIVAL_PREVIEW_DRAFT_KEY:key};
const date="2026-12-05";
const trip={airport:"CAN",date,flight:"SQ850",hotel:"Crowne Plaza Guangzhou Huadu",termsAccepted:true,preferences:[]};
const now=()=>new Date("2026-12-03T07:30:00Z");
const lookup=vi.fn(async()=>({kind:"verified",flight:{kind:"date_specific",airport:"CAN",terminal:"T2",date,flight:"SQ850",
  operatingFlight:"SQ850",origin:"SIN",localTime:"12:10",status:"scheduled",source:{name:"Test source",url:"https://example.test/flight",checkedAt:now().toISOString()}}}));
const opts={scope:{env,buyer,testBuyer:buyer,origin},now,lookup,claim:vi.fn(async()=>true)};
it("never spends a lookup or writes when mode, owner, or key is wrong",async()=>{
  lookup.mockClear();
  for(const scope of [{...opts.scope,buyer:"other"}, {...opts.scope,env:{...env,VERCEL_ENV:"production"}}, {...opts.scope,env:{...env,ARRIVAL_PREVIEW_DRAFT_KEY:undefined}}, {...opts.scope,origin:"https://www.goeast.ai"}]){
    expect(await runPreviewDraftAction("draftQuote",{trip},{...opts,scope})).toEqual({status:404});
  }
  expect(lookup).not.toHaveBeenCalled();
  expect(opts.claim).not.toHaveBeenCalled();
});
it("issues and confirms a no-payment draft from a single lookup, rejecting a changed branch before the database",async()=>{
  lookup.mockClear(); opts.claim.mockClear();
  const issued=await runPreviewDraftAction("draftQuote",{trip},opts);
  expect(issued.status).toBe(200);
  expect(issued.body).toMatchObject({preview:{checkoutAllowed:false,evidence:{terminal:"T2"}}});
  const q=issued.body as {preview:{quoteId:string};token:string};
  const claim={trip,token:q.token,quoteId:q.preview.quoteId};
  expect((await runPreviewDraftAction("claimDraftQuote",{...claim,trip:{...trip,hotel:"Crowne Plaza"}},opts)).status).toBe(409);
  expect(opts.claim).not.toHaveBeenCalled();
  expect((await runPreviewDraftAction("claimDraftQuote",claim,opts)).body).toMatchObject({state:"draft_confirmed",checkoutAllowed:false});
  expect(lookup).toHaveBeenCalledTimes(1);
  expect(opts.claim).toHaveBeenCalledTimes(1);
});
it("reads a valid confirmed receipt after quote expiry, with no lookup, and isolates download by buyer and ID",async()=>{
  const {readPreviewQuoteReceipt}=await import("../arrival-quote-receipt.mjs");
  const issued=(await runPreviewDraftAction("draftQuote",{trip},opts)).body as {preview:{quoteId:string;expiresAt:string;evidence:object}};
  expect(issued).toBeTruthy();
  lookup.mockClear();
  const row={quote_id:issued.preview.quoteId,claimed_at:now().toISOString(),expires_at:issued.preview.expiresAt,evidence:issued.preview.evidence};
  const read=vi.fn(async()=>row);
  const cfg={scope:opts.scope,read,now:()=>new Date("2026-12-03T08:00:00Z")};
  const list=new URLSearchParams("view=test-quote-receipt");
  const file=new URLSearchParams({view:"test-quote-receipt",quote:row.quote_id,file:"pdf"});
  expect(await readPreviewQuoteReceipt(list,cfg)).toMatchObject({status:200,receipt:{terminal:"T2",flight:"SQ850"}});
  expect(await readPreviewQuoteReceipt(file,cfg)).toMatchObject({status:200,artifact:{file:"pdf",bytes:expect.any(Uint8Array)}});
  expect(await readPreviewQuoteReceipt(file,{...cfg,read:async()=>null})).toEqual({status:404});
  expect(await readPreviewQuoteReceipt(file,{...cfg,now:()=>new Date("2026-12-04T07:31:00Z")})).toEqual({status:404});
  expect(await readPreviewQuoteReceipt(file,{...cfg,read:async()=>({...row,evidence:{...row.evidence,terminal:"T3"}})})).toEqual({status:404});
  read.mockClear();
  expect(await readPreviewQuoteReceipt(file,{...cfg,scope:{...cfg.scope,buyer:"00000000-0000-4000-8000-000000000006"}})).toEqual({status:404});
  expect(await readPreviewQuoteReceipt(file,{...cfg,scope:{...cfg.scope,env:{...env,VERCEL_ENV:"production"}}})).toEqual({status:404});
  expect(read).not.toHaveBeenCalled();
  expect(lookup).not.toHaveBeenCalled();
});
