// Offline QA only: runs the renderer, persists deliveries, restarts the store,
// and checks private downloads and durable notification intents. Sends no email.
import { PGlite } from "@electric-sql/pglite";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { ArrivalDelivery } from "../lib/arrival-auto-delivery.mjs";
import { runArrivalPreviewJob } from "../lib/arrival-auto-worker.mjs";

import { ARRIVAL_PREVIEW_FIXTURES } from "../lib/arrival-auto-fixture.mjs";
import { renderArrivalPreviewRecipe } from "../lib/arrival-auto-renderer.mjs";

const destination = process.argv[2];
if (!destination) throw new Error("Provide a fresh QA directory");
mkdirSync(destination);
const filesByAirport = new Map();
const env={...process.env,VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test"};
const cases=ARRIVAL_PREVIEW_FIXTURES;
const storePath = join(destination, "store");
let db = new PGlite(storePath);
try {
  await db.exec(readFileSync("supabase/arrival-autodelivery-preview/install.sql","utf8"));
  const jobs = new ArrivalDelivery(db,"preview");
  const now = new Date();
  for (const {airport,orderId,flight} of cases) {
    const input = {orderId,ownerId:"qa-"+airport,eventId:"qa-"+airport,paidAt:now,mode:"synthetic"};
    assert.equal(await jobs.enqueue(input),true);
    assert.equal(await jobs.enqueue(input),false);
    assert.equal((await jobs.status(orderId,input.ownerId)).state,"generating");
    assert.equal(await runArrivalPreviewJob({jobs,render:async (claimedId)=>{
      assert.equal(claimedId,orderId);
      const files=await renderArrivalPreviewRecipe(claimedId,{env});
      const txt=execFileSync("pdftotext",["-","-"],{input:files.pdf.data,encoding:"utf8",timeout:5000});
      assert.ok(txt.includes("QA EXAMPLE")&&txt.includes("("+airport+")")&&txt.includes(flight));
      filesByAirport.set(airport,files);
      return files;
    }}),"completed");
  }
  const timeoutOrder={orderId:"89923611-1234-4567-8989-123412341234",
    ownerId:"qa-timeout",eventId:"qa-timeout",paidAt:now,mode:"synthetic"};
  assert.equal(await jobs.enqueue(timeoutOrder),true);
  assert.equal(await runArrivalPreviewJob({jobs,clock:()=>now,render:id=>renderArrivalPreviewRecipe(id,{env})}),"retry_pending");
  assert.equal((await jobs.status(timeoutOrder.orderId,timeoutOrder.ownerId)).state,"generating");
  assert.equal(await runArrivalPreviewJob({jobs,clock:()=>new Date(+now+30*60000),render:id=>renderArrivalPreviewRecipe(id,{env})}),"idle");
  assert.equal((await jobs.status(timeoutOrder.orderId,timeoutOrder.ownerId)).state,"timed_out");
  await db.close();
  db = new PGlite(storePath);
  const jobsAgain = new ArrivalDelivery(db,"preview");
  for (const {airport,orderId} of cases) {
    const files=filesByAirport.get(airport);
    const owner = "qa-"+airport;
    assert.equal(await jobsAgain.status(orderId,"qa-unrelated"),null);
    assert.equal((await jobsAgain.status(orderId,owner)).state,"completed");
    for(const format of ["pdf","png"]) {
      assert.equal(await jobsAgain.download(orderId,"qa-unrelated",format),null);
      const bytes = await jobsAgain.download(orderId,owner,format);
      writeFileSync(join(destination,airport+"."+format),bytes);
      assert.equal(createHash("sha256").update(bytes).digest("hex"),files[format].sha256);
    }
  }
  const {rows:[{pending}]} = await db.query("select count(*)::int as pending from arrival_auto_preview.jobs where notice_state='pending'");
  assert.equal(pending,cases.length);
  console.log(JSON.stringify({airports:cases.map(x=>x.airport),privateAttachments:cases.length*2,timedOutJobs:1,pendingEmails:pending,emailsSent:0},null,2));
} finally {
  await db.close();
}
