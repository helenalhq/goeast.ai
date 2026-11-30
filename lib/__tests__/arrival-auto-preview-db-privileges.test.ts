import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const runtime = "goeast_arrival_orders_runtime";
const table = "arrival_auto_preview.jobs";
const ownId = "8aa2a7e7-5991-4b19-91a0-31610d041da0";
const otherId = "9aa2a7e7-5991-4b19-91a0-31610d041da0";

beforeAll(async () => {
  await db.exec(`create role ${runtime}`);
  for (const file of ["install", "reader"]) {
    await db.exec(readFileSync(`supabase/arrival-autodelivery-preview/${file}.sql`, "utf8"));
  }
  await db.query(
    `insert into ${table} (order_id,owner_id,event_id,paid_at,deadline)
     values ($1,'qa-a','qa-a',now(),now()+interval '30 minutes'),
            ($2,'qa-b','qa-b',now(),now()+interval '30 minutes')`,
    [ownId, otherId],
  );
  await db.exec(`set role ${runtime}`);
}, 20_000);

afterAll(async () => db.close());

describe("automatic Preview database grants", () => {
  it("filters another owner's order at the database even without an application WHERE clause", async () => {
    await db.transaction(async (tx) => {
      await tx.query("select set_config('arrival_auto_preview.owner', 'qa-a', true)");
      expect((await tx.query(`select order_id from ${table}`)).rows).toEqual([{ order_id: ownId }]);
      await tx.query("select set_config('arrival_auto_preview.owner', 'qa-b', true)");
      expect((await tx.query(`select order_id from ${table}`)).rows).toEqual([{ order_id: otherId }]);
    });
    expect((await db.query(`select order_id from ${table}`)).rows).toEqual([]);
  });

  it("rejects writes and does not expose payment event identifiers to the web reader", async () => {
    await expect(db.query(`update ${table} set state='timed_out'`)).rejects.toMatchObject({ code: "42501" });
    await expect(db.query(`select event_id from ${table}`)).rejects.toMatchObject({ code: "42501" });
  });
});
