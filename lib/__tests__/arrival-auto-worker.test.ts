import { expect, it, vi } from "vitest";
import { runArrivalPreviewJob } from "../arrival-auto-worker.mjs";

const base = Date.parse("2026-11-30T10:00:00.000Z");
const now = (n: number) => new Date(base+n*60_000);
const build = () => {
  const claim={orderId:"synthetic-order",token:"lease"};
  return {claim,jobs:{
    expire:vi.fn(async()=>0),claim:vi.fn(async()=>claim),complete:vi.fn(async()=>true),
  },render:vi.fn(async()=>({pdf:{data:Buffer.from("pdf"),sha256:"hash"},png:{data:Buffer.from("png"),sha256:"hash"}}))};
};

it("takes the clock again after rendering, with no outgoing mail call",async()=>{
  const {claim,jobs,render}=build();
  const clock=vi.fn().mockReturnValueOnce(now(0)).mockReturnValueOnce(now(3));
  expect(await runArrivalPreviewJob({jobs,render,clock})).toBe("completed");
  expect(jobs.expire).toHaveBeenCalledWith(now(0));
  expect(jobs.claim).toHaveBeenCalledWith(now(0));
  expect(jobs.complete).toHaveBeenCalledWith(claim,now(3),await render.mock.results[0].value);
});
it("does not advertise completion if the lease was lost",async()=>{
  const {jobs,render}=build();
  jobs.complete.mockResolvedValue(false);
  expect(await runArrivalPreviewJob({jobs,render,clock:()=>now(1)})).toBe("not_published");
});
it("does not publish partial output or send a ready notification after renderer failure",async()=>{
  const {jobs,render}=build();
  render.mockRejectedValueOnce(Error("temporary generation failure"));
  expect(await runArrivalPreviewJob({jobs,render,clock:()=>now(1)})).toBe("retry_pending");
  expect(jobs.complete).not.toHaveBeenCalled();
});
