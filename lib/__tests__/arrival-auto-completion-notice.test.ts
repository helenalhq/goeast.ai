import { expect, it, vi } from "vitest";
import { dispatchArrivalPreviewCompletion } from "../arrival-auto-completion-notice.mjs";
const id="f0000000-0000-4000-8000-000000000001", receipt="f0000000-0000-4000-8000-000000000002";
const env={...process.env,VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:"https://preview.goeast.ai",ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes"};
const settings={mode:"test",key:"re_TEST",to:"qa@example.test"};
const now=new Date("2026-12-01T00:00:00Z");
it("sends only to the configured QA mailbox with no attachment and a stable retry key",async()=>{
  const fetchImpl=vi.fn().mockRejectedValueOnce(Error("unknown")).mockResolvedValueOnce(Response.json({id:receipt}));
  const jobs={claimCompletionNotice:vi.fn().mockResolvedValue({orderId:id,token:"lease"}),recordCompletionNotice:vi.fn().mockResolvedValue(true)};
  const input={jobs,settings,env,fetchImpl,clock:()=>now};
  expect(await dispatchArrivalPreviewCompletion(input)).toBe("retry_pending");
  expect(await dispatchArrivalPreviewCompletion(input)).toBe("accepted");
  const [endpoint,req]=fetchImpl.mock.calls[0];
  expect(endpoint).toBe("https://api.resend.com/emails");
  expect(req.headers["Idempotency-Key"]).toBe(fetchImpl.mock.calls[1][1].headers["Idempotency-Key"]);
  expect(JSON.parse(req.body)).toMatchObject({to:["qa@example.test"],subject:"[TEST] GoEast report is ready"});
  expect(JSON.parse(req.body)).not.toHaveProperty("attachments");
  expect(jobs.recordCompletionNotice).toHaveBeenNthCalledWith(1,{orderId:id,token:"lease"},null,now);
  expect(jobs.recordCompletionNotice).toHaveBeenNthCalledWith(2,{orderId:id,token:"lease"},receipt,now);
});
it("never claims or sends outside the canonical Preview project or without a QA transport",async()=>{
  const jobs={claimCompletionNotice:vi.fn(),recordCompletionNotice:vi.fn()},fetchImpl=vi.fn();
  for(const patch of [{VERCEL_ENV:"production"},{ARRIVAL_ORDERS_DB_PROJECT:"vdmpcrgpvjeuozbalbpt"},{ARRIVAL_AUTO_PREVIEW_SETTLEMENT:undefined}]){
    expect(await dispatchArrivalPreviewCompletion({jobs,settings,env:{...env,...patch},fetchImpl})).toBe("disabled");
  }
  expect(jobs.claimCompletionNotice).not.toHaveBeenCalled();
  expect(fetchImpl).not.toHaveBeenCalled();
});
it("alerts only QA operations after timeout, retries with the same key and never offers a download",async()=>{
  const {dispatchArrivalPreviewTimeout}=await import("../arrival-auto-completion-notice.mjs");
  const fetchImpl=vi.fn().mockResolvedValueOnce(new Response("",{status:503})).mockResolvedValueOnce(Response.json({id:receipt}));
  const claim={orderId:id,token:"lease",deadline:now.toISOString()};
  const jobs={claimTimeoutNotice:vi.fn().mockResolvedValue(claim),recordTimeoutNotice:vi.fn().mockResolvedValue(true)};
  const input={jobs,settings,env,fetchImpl,clock:()=>now};
  expect(await dispatchArrivalPreviewTimeout({...input,env:{...env,VERCEL_ENV:"production"}})).toBe("disabled");
  expect(jobs.claimTimeoutNotice).not.toHaveBeenCalled();
  expect(await dispatchArrivalPreviewTimeout(input)).toBe("retry_pending");
  expect(await dispatchArrivalPreviewTimeout(input)).toBe("accepted");
  const [,req]=fetchImpl.mock.calls[0], email=JSON.parse(req.body);
  expect(req.headers["Idempotency-Key"]).toBe("goeast-arrival-preview-timeout-"+id);
  expect(req.headers["Idempotency-Key"]).toBe(fetchImpl.mock.calls[1][1].headers["Idempotency-Key"]);
  expect(email).toMatchObject({to:["qa@example.test"],subject:"[TEST] GoEast report delivery timed out"});
  expect(email).not.toHaveProperty("attachments");
  expect(email.text).toContain(id);
  expect(email.text).toContain("No refund was initiated");
  expect(email.text).not.toContain("/order/");
  expect(jobs.recordTimeoutNotice).toHaveBeenLastCalledWith(claim,receipt,now);
});
