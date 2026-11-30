// Offline QA only: runs the renderer, persists deliveries, restarts the store,
// and checks private downloads and durable notification intents. Sends no email.
import { PGlite } from "@electric-sql/pglite";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { ArrivalDelivery } from "../lib/arrival-auto-delivery.mjs";
import { runArrivalPreviewJob } from "../lib/arrival-auto-worker.mjs";

const destination = process.argv[2];
if (!destination) throw new Error("Provide a fresh QA directory");
mkdirSync(destination);
const renderDir = join(destination, "rendered");
const render = spawnSync(process.execPath, ["scripts/prove-arrival-automation.mjs",renderDir], {encoding:"utf8",timeout:90_000});
if (render.status !== 0) throw new Error(render.stderr || String(render.error));
const cases = JSON.parse(readFileSync(join(renderDir, "results.json")));
const storePath = join(destination, "store");
let db = new PGlite(storePath);
try {
  await db.exec(readFileSync("supabase/arrival-autodelivery-preview/install.sql","utf8"));
  const jobs = new ArrivalDelivery(db,"preview");
  const now = new Date();
  for (const {airport,checksums} of cases) {
    const path = join(renderDir,airport);
    const {orderId} = JSON.parse(readFileSync(join(path,"recipe.json")));
    const input = {orderId,ownerId:"qa-"+airport,eventId:"qa-"+airport,paidAt:now,mode:"synthetic"};
    assert.equal(await jobs.enqueue(input),true);
    assert.equal(await jobs.enqueue(input),false);
    assert.equal((await jobs.status(orderId,input.ownerId)).state,"generating");
    assert.equal(await runArrivalPreviewJob({jobs,render:async (claimedId)=>{
      assert.equal(claimedId,orderId);
      return {pdf:{data:readFileSync(join(path,"report.pdf")),sha256:checksums.pdf},
        png:{data:readFileSync(join(path,"address.png")),sha256:checksums.png}};
    }}),"completed");
  }
  await db.close();
  db = new PGlite(storePath);
  const jobsAgain = new ArrivalDelivery(db,"preview");
  for (const {airport,checksums} of cases) {
    const {orderId} = JSON.parse(readFileSync(join(renderDir,airport,"recipe.json")));
    const owner = "qa-"+airport;
    assert.equal(await jobsAgain.status(orderId,"qa-unrelated"),null);
    assert.equal((await jobsAgain.status(orderId,owner)).state,"completed");
    for(const format of ["pdf","png"]) {
      assert.equal(await jobsAgain.download(orderId,"qa-unrelated",format),null);
      const bytes = await jobsAgain.download(orderId,owner,format);
      assert.equal(createHash("sha256").update(bytes).digest("hex"),checksums[format]);
    }
  }
  const {rows:[{pending}]} = await db.query("select count(*)::int as pending from arrival_auto_preview.jobs where notice_state='pending'");
  assert.equal(pending,cases.length);
  console.log(JSON.stringify({airports:cases.map(x=>x.airport),privateAttachments:cases.length*2,pendingEmails:pending,emailsSent:0},null,2));
} finally {
  await db.close();
}
