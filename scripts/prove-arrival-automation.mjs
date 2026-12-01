// QA-only offline fixture. No payment, customer data, outbound network, or email.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ARRIVAL_PREVIEW_FIXTURES, arrivalPreviewRecipe } from "../lib/arrival-auto-fixture.mjs";

const output=process.argv[2];
if(!output)throw Error("Provide a fresh output directory");
mkdirSync(output); // refuse to overwrite earlier evidence
const reports=[];
for(const c of ARRIVAL_PREVIEW_FIXTURES){
  const {airport}=c;
  const start=performance.now();
  const {recipe,expectedExitLocal}=arrivalPreviewRecipe(c.orderId);
  const sub=join(output,airport);mkdirSync(sub);
  const input=join(sub,"recipe.json");writeFileSync(input,JSON.stringify(recipe,null,2));
  const render=spawnSync(process.env.PYTHON??"python",["scripts/render-arrival-order.py",input,sub],{encoding:"utf8",timeout:30_000});
  if(render.status!==0)throw Error(render.stderr||String(render.error));
  const manifest=JSON.parse(readFileSync(join(sub,"manifest.json"),"utf8"));
  for(const [key,name] of [["pdf","report.pdf"],["png","address.png"]]){
    const sha=createHash("sha256").update(readFileSync(join(sub,name))).digest("hex");
    if(sha!==manifest.sha256[key])throw Error("Artifact checksum mismatch");
  }
  const pdf=spawnSync("pdftotext",[join(sub,"report.pdf"),"-"],{encoding:"utf8",timeout:5000});
  if(pdf.status!==0||!pdf.stdout.includes("QA EXAMPLE")||!pdf.stdout.includes("("+airport+")")||!pdf.stdout.includes(c.flight)||
    (airport!=="PVG"&&pdf.stdout.includes("Pudong")))throw Error("Wrong airport or QA label in PDF");
  reports.push({airport,fictional:true,expectedExitLocal,milliseconds:Math.round(performance.now()-start),checksums:manifest.sha256});
}
writeFileSync(join(output,"results.json"),JSON.stringify(reports,null,2)+"\n");
console.log(JSON.stringify(reports));
