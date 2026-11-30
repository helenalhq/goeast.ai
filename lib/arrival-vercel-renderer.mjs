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
  line("Airport: Shanghai Pudong (PVG), "+trip.terminal,709,13,bold);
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
