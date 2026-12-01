import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import font from "./arrival-qa-assets/noto-test-card.mjs";
import latinFont from "./arrival-qa-assets/dejavu-test-card.mjs";
import { allowAutomaticPreview } from "./arrival-auto-preview-http.mjs";
import { makeSettledQAPacket } from "./arrival-auto-online-worker.mjs";

const packed=data=>({data,sha256:createHash("sha256").update(data).digest("hex")});

export async function renderVercelArrivalQA(id,{env,trip}){
  if(process.env.VERCEL_ENV==="production"||!allowAutomaticPreview(env)||env.ARRIVAL_AUTO_PREVIEW_SETTLEMENT!=="yes")throw Error("Preview renderer only");
  const packet=makeSettledQAPacket(id,trip);
  if(!packet)throw Error("No bound QA itinerary");
  const escape=text=>text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="360" viewBox="0 0 1100 360">
    <rect width="1100" height="360" fill="#edf5f2"/>
    <rect x="0" y="0" width="14" height="360" fill="#006458"/>
    <text x="48" y="70" font-family="DejaVu Sans" font-size="27" fill="#006458">GOEAST / QA ONLY</text>
    <text x="48" y="147" font-family="Noto Sans CJK SC" font-size="50" fill="#132f31">${escape(packet.cnPrompt)}</text>
    <text x="48" y="220" font-family="Noto Sans CJK SC" font-size="48" fill="#132f31">${escape(packet.cnAddress)}</text>
    <text x="48" y="294" font-family="DejaVu Sans" font-size="24" fill="#132f31">Fictional address. Not for travel.</text>
    </svg>`;
  const dir=await mkdtemp(join(tmpdir(),"goeast-vercel-qa-"));
  let png;
  try{
    const files=[join(dir,"qa-chinese.otf"),join(dir,"qa-latin.ttf")];
    await Promise.all([writeFile(files[0],Buffer.from(font,"base64")),writeFile(files[1],Buffer.from(latinFont,"base64"))]);
    png=Buffer.from(new Resvg(svg,{font:{loadSystemFonts:false,fontFiles:files}}).render().asPng());
  }finally{await rm(dir,{recursive:true,force:true});}
  const doc=await PDFDocument.create();
  doc.setTitle("GoEast Arrival Check / QA only");
  const regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const page=doc.addPage([595.28,841.89]);
  const ink=rgb(0.08,0.18,0.19),teal=rgb(0,0.39,0.34);
  const line=(text,y,size=11,type=regular,color=ink)=>page.drawText(text,{x:48,y,font:type,size,color});
  line("GOEAST / ARRIVAL CHECK",782,25,bold,teal);
  line("TEST ORDER ONLY. NOT FOR TRAVEL.",749,14,bold);
  line("Airport: "+(packet.trip.airport==="PKX"?"Beijing Daxing (PKX)":"Shanghai Pudong (PVG)")+", "+trip.terminal,709,13,bold);
  line("Fictional flight "+trip.flight+" / "+trip.date+" at "+trip.localTime+" local time",682);
  line("Fictional hotel: "+trip.hotel,657);
  line("What this report verifies",610,14,bold,teal);
  line("One test payment is linked to one PDF and one Chinese address card.",585);
  if(trip.preferences.length)line("Selected constraints: "+trip.preferences.join(", ").replaceAll("_"," "),558);
  line("All transport details are illustrative. This is not a verified route.",518);
  line("The matching PNG can be downloaded from the private order page.",492);
  const embedded=await doc.embedPng(png);
  page.drawImage(embedded,{x:48,y:252,width:499,height:499*360/1100});
  line("Order reference: "+id,212,9);
  line("Preview / Creem Test only",185,9);
  return {pdf:packed(Buffer.from(await doc.save())),png:packed(png)};
}

/** An evidence-bound internal rehearse-only report, not the fictional worker template. */
export async function renderVercelArrivalBoundPreview(id,{env,bound}){
  const {readPreviewEvidencePacket}=await import("./arrival-preview-evidence-packet.mjs");
  const packet=readPreviewEvidencePacket(id,bound,env);
  if(!packet)throw Error("Missing or mismatched settled Preview evidence");
  const {facts:f,digest}=packet;
  const {default:hotelFont}=await import("./arrival-qa-assets/noto-shatr-card.mjs");
  const escape=text=>text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="360" viewBox="0 0 1100 360">
    <rect width="1100" height="360" fill="#edf5f2"/>
    <rect width="14" height="360" fill="#006458"/>
    <text x="48" y="70" font-family="DejaVu Sans" font-size="27" fill="#006458">GOEAST / PREVIEW TEST ONLY</text>
    <text x="48" y="147" font-family="Noto Sans CJK SC" font-size="49" fill="#132f31">${escape(f.cnName)}</text>
    <text x="48" y="226" font-family="Noto Sans CJK SC" font-size="45" fill="#132f31">${escape(f.cnAddress)}</text>
    <text x="48" y="296" font-family="DejaVu Sans" font-size="24" fill="#132f31">Rehearsal only. No room reservation verified.</text>
  </svg>`;
  const dir=await mkdtemp(join(tmpdir(),"goeast-bound-qa-"));
  let png;
  try{
    const files=[join(dir,"hotel-chinese.otf"),join(dir,"qa-latin.ttf")];
    await Promise.all([writeFile(files[0],Buffer.from(hotelFont,"base64")),writeFile(files[1],Buffer.from(latinFont,"base64"))]);
    png=Buffer.from(new Resvg(svg,{font:{loadSystemFonts:false,fontFiles:files}}).render().asPng());
  }finally{await rm(dir,{recursive:true,force:true});}
  const doc=await PDFDocument.create(),page=doc.addPage([595.28,841.89]);
  doc.setTitle("GoEast Arrival Check / evidence-bound Preview");
  const regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const ink=rgb(.08,.18,.19),teal=rgb(0,.39,.34);
  const line=(text,y,size=11,type=regular,color=ink)=>page.drawText(text,{x:48,y,font:type,size,color});
  line("GOEAST / ARRIVAL CHECK",782,25,bold,teal);
  line("PREVIEW TEST ONLY. NOT FOR TRAVEL.",749,14,bold);
  line(`Arrival: ${f.flight} - ${f.date} ${f.localTime} China time - PVG ${f.terminal}`,710,13,bold);
  line("Time recorded at verification; airline and airport updates can change it.",690);
  line("Courtyard Shanghai International Tourism and Resorts Zone",653,12,bold);
  line("Hotel address and front-desk hours checked; no booking or room hold verified.",632);
  line("After customs, follow official Taxi signs to ground-level arrivals.",593);
  line("Use the official 24-hour taxi queue outside Door 26 at Terminal 2.",573);
  line("Follow temporary signage and confirm late check-in with the property.",553);
  if(f.preferences.length)line("Selected constraints: "+f.preferences.join(", ").replaceAll("_"," "),526);
  line("Airport and hotel sources:",482,11,bold);
  line(f.transportSource,461,8);
  line(f.hotelSource,443,8);
  line(`Flight evidence checked: ${f.checkedAt}`,422,10);
  const embedded=await doc.embedPng(png);
  page.drawImage(embedded,{x:48,y:232,width:499,height:499*360/1100});
  line("Order: "+id,194,9);
  line("Evidence SHA-256: "+digest,173,8);
  return {pdf:packed(Buffer.from(await doc.save())),png:packed(png)};
}
