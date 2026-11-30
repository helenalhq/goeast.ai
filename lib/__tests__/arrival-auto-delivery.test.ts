import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { ArrivalDelivery } from "../arrival-auto-delivery.mjs";

const paid = "2026-11-30T09:00:00.000Z";
const t = (m: number) => new Date(Date.parse(paid) + m * 60_000);
const sample = (data: Buffer) => ({data, sha256: createHash("sha256").update(data).digest("hex")});
const files = { pdf: sample(Buffer.from("%PDF-1.4\nqa")), png: sample(Buffer.from([137,80,78,71,13,10,26,10,12])) };
const input = { orderId: "6199761a-8da4-45e0-bb10-867da0d376fe", ownerId: "synthetic-user", eventId:"test-event-1", paidAt: t(0), mode:"synthetic" };
let db: PGlite, jobs: ArrivalDelivery;
beforeEach(async () => {
  db = new PGlite();
  await db.exec(readFileSync("supabase/arrival-autodelivery-preview/install.sql", "utf8"));
  jobs = new ArrivalDelivery(db, "preview");
});
afterEach(async () => db?.close());

describe("automatic arrival durable QA delivery", () => {
  it("gates production, live events and cross-order event reuse", async () => {
    expect(() => new ArrivalDelivery(db, "production")).toThrow();
    await expect(jobs.enqueue({...input,mode:"live"})).rejects.toThrow();
    await jobs.enqueue(input);
    expect(await jobs.enqueue({...input,orderId:"3f331c4d-2b8d-49e5-9f16-e4b72aeca2cb"})).toBe(false);
  });
  it("deduplicates and does not extend the deadline; status is owner-scoped and does not claim jobs", async () => {
    expect(await jobs.enqueue(input)).toBe(true);
    expect(await jobs.enqueue({...input,eventId:"test-event-2",paidAt:t(5)})).toBe(false);
    expect(await jobs.status(input.orderId,"other")).toBeNull();
    expect(await jobs.download(input.orderId,input.ownerId,"pdf")).toBeNull();
    expect(await jobs.status(input.orderId,input.ownerId)).toEqual({state:"generating",deadline:t(30).toISOString()});
    expect(await jobs.claim(t(1))).not.toBeNull();
    expect(await jobs.claim(t(1))).toBeNull();
  });
  it("reclaims an expired lease and fences the stale worker", async () => {
    await jobs.enqueue(input);
    const first = (await jobs.claim(t(1)))!;
    const later = (await jobs.claim(t(6)))!;
    expect(await jobs.complete(first,t(7),files)).toBe(false);
    expect(await jobs.complete(later,t(7),files)).toBe(true);
    expect(await jobs.complete(later,t(7),files)).toBe(false);
  });
  it("only completes with intact files and records exactly one email intent without trip details", async () => {
    await jobs.enqueue(input);
    const claim = (await jobs.claim(t(1)))!;
    await expect(jobs.complete(claim,t(2),{...files,pdf:{...files.pdf,sha256:"wrong"}})).rejects.toThrow();
    expect(await jobs.status(input.orderId,input.ownerId)).toMatchObject({state:"generating"});
    expect(await jobs.complete(claim,t(2),files)).toBe(true);
    const reopened = new ArrivalDelivery(db,"preview");
    expect(await reopened.status(input.orderId,input.ownerId)).toMatchObject({state:"completed"});
    expect(await reopened.download(input.orderId,"other","pdf")).toBeNull();
    expect(await reopened.download(input.orderId,input.ownerId,"pdf")).toEqual(files.pdf.data);
    expect(await reopened.download(input.orderId,input.ownerId,"png")).toEqual(files.png.data);
    const result = await db.query("select order_id, notice_state from arrival_auto_preview.jobs where notice_state = 'pending'");
    expect(result.rows).toEqual([{order_id:input.orderId,notice_state:"pending"}]);
  });
  it("limits the Preview web role to its signed-in owner's rows and denies writes", async () => {
    await jobs.enqueue(input);
    await db.exec("create role goeast_arrival_orders_runtime");
    await db.exec(readFileSync("supabase/arrival-autodelivery-preview/reader.sql","utf8"));
    await db.exec("set role goeast_arrival_orders_runtime");
    try {
      expect((await db.query("select order_id,state from arrival_auto_preview.jobs")).rows).toEqual([]);
      await db.query("select pg_catalog.set_config('arrival_auto_preview.owner', $1, false)",[input.ownerId]);
      expect((await db.query("select order_id,state from arrival_auto_preview.jobs")).rows).toEqual([{order_id:input.orderId,state:"generating"}]);
      await expect(db.query("update arrival_auto_preview.jobs set state='timed_out'")).rejects.toThrow(/permission denied/);
      await expect(db.query("select event_id from arrival_auto_preview.jobs")).rejects.toThrow(/permission denied/);
    } finally {await db.exec("reset role");}
  });
  it("cannot publish at the deadline even after a lease claim", async () => {
    await jobs.enqueue(input);
    const claim = (await jobs.claim(t(29)))!;
    expect(await jobs.complete(claim,t(30),files)).toBe(false);
    expect(await jobs.expire(t(30))).toBe(1);
    expect(await jobs.status(input.orderId,input.ownerId)).toMatchObject({state:"timed_out"});
    expect(await jobs.claim(t(31))).toBeNull();
    expect(await jobs.download(input.orderId,input.ownerId,"pdf")).toBeNull();
  });
});
