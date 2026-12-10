import assert from "node:assert/strict";
import { mkdir,writeFile } from "node:fs/promises";
import {resolve} from "node:path";
import {performance} from "node:perf_hooks";
import {PDFDocument,PDFDict,PDFName,PDFString} from "pdf-lib";
import {submit,review,accept,deliver} from "../../lib/itinerary-pilot/flow.mjs";
import {cases,today,now} from "./fixtures.mjs";
const target=process.argv[2];
if(!target)throw new Error("Provide an output directory");
const out=resolve(target);
await mkdir(out,{recursive:true});
const results=[];
for (const c of cases) {
 const start=performance.now();
 const request=submit(c.brief,{id:c.id,today});
 const response=review(request,c.decision,{today,now});
 const stops=new Set(c.brief.cities).size;
 if(response.state==="quote_ready"){
  const granted=accept(response,{acknowledged:true,now:today+"T12:05:00Z"});
  const pdf=await deliver(granted,{today});
  assert.equal(pdf.payment,"not_charged");
  const pages=(await PDFDocument.load(pdf.pdf)).getPages();
  const urls=new Set();
  for(const p of pages)for(const ref of p.node.Annots()?.asArray()??[]){
   const annotation=p.doc.context.lookup(ref,PDFDict);
   const action=annotation.lookup(PDFName.of("A"),PDFDict);
   urls.add(action.lookup(PDFName.of("URI"),PDFString).decodeText());
  }
  assert.deepEqual(urls,new Set(response.quote.draft.sources.map(s=>s.url)));
  const links=urls.size;
  assert.equal(response.quote.draft.legs.length,response.quote.draft.stays.length-1);
  await writeFile(resolve(out,c.id+".pdf"),pdf.pdf);
  results.push({id:c.id,stops,legs:response.quote.draft.legs.length,days:response.quote.draft.days.length,pages:pages.length,sourceLinks:links,result:"delivered",localProcessingMs:Math.round(performance.now()-start)});
 }else{
  assert.equal(response.state,c.decision.kind);
  assert.throws(()=>accept(response,{acknowledged:true,now}),/eligible quote/);
  await assert.rejects(deliver(response,{today}),/accepted/);
  results.push({id:c.id,stops,result:response.state,reason:response.reason,localProcessingMs:Math.round(performance.now()-start)});
 }
}
assert.equal(results.length,10);
assert.equal(results.filter(r=>r.stops>=4&&r.result==="delivered").length,6);
assert.equal(results.filter(r=>r.result==="delivered").length,8);
await writeFile(resolve(out,"results.json"),JSON.stringify({asOf:today,mode:"local pilot; no payment, no email",manualReviewTimeMeasured:false,results},null,2));
console.log(JSON.stringify(results,null,2));
