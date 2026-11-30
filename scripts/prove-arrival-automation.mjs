// QA-only offline fixture. No payment, customer data, outbound network, or email.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { checkAutomaticArrival } from "../lib/arrival-automation.mjs";

const output=process.argv[2];
if(!output)throw Error("Provide a fresh output directory");
mkdirSync(output); // refuse to overwrite earlier evidence
const now=new Date("2026-12-01T00:00:00Z"), date="2026-12-04", checked="2026-11-30";
const source=name=>({name,url:"https://example.test/"+name,checkedAt:"2026-11-30T23:00:00.000Z",validThrough:"2026-12-10"});
const cases=[
  ["PVG","T2","23:30"], ["SHA","T1","00:05"], ["PEK","T3","00:05"], ["PKX","Main terminal","00:05"],
  ["CAN","T3","00:05"], ["CKG","T3A","00:05"], ["TFU","T1","00:05"], ["CTU","T2","00:05"],
].map(([airport,terminal,localTime],i)=>({airport,terminal,localTime,flight:"ZZ000"+(i+1),
  orderId:(i+1)+"3797201-764b-4fae-902e-0267d22cd96c"}));
const reports=[];
for(const c of cases){
  const start=performance.now(), hotelName="QA Fictional Hotel "+c.airport;
  const trip={airport:c.airport,date,flight:c.flight,hotel:hotelName,preferences:["no_mobile_data"]};
  const flight={...trip,terminal:c.terminal,localTime:c.localTime,source:source("fictional-flight")};
  const hotel={airport:c.airport,name:hotelName,addressEnglish:"1 Fictional Road — not a real address",
    cnAddress:"虚构测试地址，不可用于出行",cnPrompt:"仅供测试，请勿用于实际出行",hotelPhone:"000 000 0000",source:source("fictional-hotel")};
  const taxi={airport:c.airport,terminal:c.terminal,forDate:c.airport==="PVG"?"2026-12-05":date,mode:"taxi",lastBoarding:null,
    steps:["QA only: identify the terminal signs.","QA only: locate the staffed queue.","QA only: show the test address card."],source:source("fictional-taxi")};
  const data={flights:[flight],hotels:[hotel],routes:[taxi]};
  const result=checkAutomaticArrival(trip,data,now);
  if(result.status!=="ready")throw Error(c.airport+": "+result.reason);
  for(const [kind,bad,reason] of [
    ["hotel",{...data,hotels:[hotel,{...hotel,cnAddress:"另一个虚构测试地址"}]},"hotel_ambiguous"],
    ["late route",{...data,routes:[{...taxi,forDate:"2026-12-03"}]},"route_unverified"],
  ]){
    if(checkAutomaticArrival(trip,bad,now).reason!==reason)throw Error("Allowed incompatible "+kind);
  }
  const {airport,...packetTrip}=result.trip;
  const recipe={orderId:c.orderId,version:1,purpose:"qa",trip:airport==="PVG"?packetTrip:{...packetTrip,airport},
    decision:"AUTOMATED QA FIXTURE. Illustrates a taxi-first late-arrival plan. Do not travel using this sample.",
    steps:result.route.steps,preferencePlans:{no_mobile_data:"QA example: save the report and address card before flying."},
    fallbacks:[{when:"If signage changes",action:"QA example: follow posted signs and ask a staffed desk."},
      {when:"If payment is unavailable",action:"QA example: verify available payment options before boarding."}],
    checklist:["This report cannot be used as real travel guidance.","Review the example output structure only."],
    boundary:"Fictional flight, address and timing. No live sources, no customer order and no payment.",
    addressEnglish:hotel.addressEnglish,cnAddress:hotel.cnAddress,cnPrompt:hotel.cnPrompt,hotelPhone:hotel.hotelPhone,
    phrases:[{en:"This is only a test.",zh:"这只是测试。"},
      {en:"Where is the service desk?",zh:"请问服务台在哪里？"}],
    sources:Object.entries(result.sources).map(([kind,item])=>({kind,name:item.name,url:item.url,checked,finding:"Synthetic QA evidence. No travel claims."}))};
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
  reports.push({airport,fictional:true,expectedExitLocal:result.expectedExitLocal,milliseconds:Math.round(performance.now()-start),checksums:manifest.sha256});
}
writeFileSync(join(output,"results.json"),JSON.stringify(reports,null,2)+"\n");
console.log(JSON.stringify(reports));
