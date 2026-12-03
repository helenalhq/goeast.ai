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
