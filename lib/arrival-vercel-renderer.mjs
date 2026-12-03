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
import {buildVerifiedArrivalReport} from "./arrival-verified-report.mjs";
import {isId} from "./arrival-order-binding.mjs";
import { buildBoundPreviewReport } from "./arrival-bound-report-content.mjs";
import { previewArrivalProfiles } from "./arrival-preview-ground-profiles.mjs";

// Only explicitly bundled glyph sets may render a physical hotel card.
const boundFonts={"noto-shatr":()=>import("./arrival-qa-assets/noto-shatr-card.mjs"),
  "noto-bjscahi":()=>import("./arrival-qa-assets/noto-bjscahi-card.mjs"),
  "noto-guhgh":()=>import("./arrival-qa-assets/noto-guhgh-card.mjs"),
  "noto-b7l0":()=>import("./arrival-qa-assets/noto-b7l0-card.mjs"),
  "noto-ctuta":()=>import("./arrival-qa-assets/noto-ctuta-card.mjs")};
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
  const profile=Object.hasOwn(previewArrivalProfiles,f.hotelBranchId)?previewArrivalProfiles[f.hotelBranchId]:null;
  const report=buildBoundPreviewReport(f,profile);
  return renderExactArrivalArtifacts(id,{report,digest,preferences:f.preferences,checkedAt:f.checkedAt,refLabel:"Order",title:"GoEast Arrival Check / evidence-bound Preview"});
}

/** Renders an internal, no-payment artifact from the stored confirmation, never from an HTTP body. */
export async function renderNoPayQuotedReport(confirmation,{registry,confirmedAt}){
  const f=confirmation?.evidence;
  const at=confirmedAt instanceof Date?+confirmedAt:NaN;
  if(process.env.VERCEL_ENV==="production"||!isId(confirmation?.quoteId)||confirmation.checkoutAllowed!==false||
    !Number.isFinite(at)||!(Date.parse(f?.flightCheckedAt)<=at&&at<Date.parse(confirmation.expiresAt)&&
      Date.parse(confirmation.expiresAt)<=Date.parse(f?.expiresAt)))throw Error("Missing current no-pay quote confirmation");
  const report=buildVerifiedArrivalReport(f,registry);
  const digest=createHash("sha256").update(JSON.stringify(f)).digest("hex");
  return renderExactArrivalArtifacts(confirmation.quoteId,{report,digest,preferences:[],checkedAt:f.flightCheckedAt,refLabel:"Test quote",title:"GoEast Arrival Check / no-payment quote rehearsal"});
}

async function renderExactArrivalArtifacts(id,{report,digest,preferences,checkedAt,refLabel,title}){
  if(!report||!Object.hasOwn(boundFonts,report.font))throw Error("No approved report format for the bound airport and hotel");
  const {default:hotelFont}=await boundFonts[report.font]();
  const escape=text=>text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="360" viewBox="0 0 1100 360">
    <rect width="1100" height="360" fill="#edf5f2"/>
    <rect width="14" height="360" fill="#006458"/>
    <text x="48" y="70" font-family="DejaVu Sans" font-size="27" fill="#006458">GOEAST / PREVIEW TEST ONLY</text>
    <text x="48" y="147" font-family="Noto Sans CJK SC" font-size="49" fill="#132f31">${escape(report.cnName)}</text>
    <text x="48" y="226" font-family="Noto Sans CJK SC" font-size="45" fill="#132f31">${escape(report.cnAddress)}</text>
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
  doc.setTitle(title);
  const regular=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
  const ink=rgb(.08,.18,.19),teal=rgb(0,.39,.34);
  const line=(text,y,size=11,type=regular,color=ink)=>page.drawText(text,{x:48,y,font:type,size,color});
  line("GOEAST / ARRIVAL CHECK",782,25,bold,teal);
  line("PREVIEW TEST ONLY. NOT FOR TRAVEL.",749,14,bold);
  const wrap=(label,text,y,size=10,type=regular)=>{
    const prefix=label?label+": ":"";
    const words=(prefix+text).split(" ");
    const rows=[];
    let current="";
    for(const word of words){
      let next=current?current+" "+word:word;
      if(type.widthOfTextAtSize(next,size)<=499){current=next;continue;}
      if(current)rows.push(current);
      current="";
      for(const ch of word){
        next=current+ch;
        if(type.widthOfTextAtSize(next,size)>499){rows.push(current);current=ch;}else current=next;
      }
    }
    if(current)rows.push(current);
    for(const row of rows){line(row,y,size,type);y-=14;}
    return y;
  };
  let y=wrap("Arrival",report.arrival,710,12,bold);
  y=wrap("","Time recorded at verification; airline and airport updates can change it.",y-6);
  y=wrap("",report.hotelName,y-12,12,bold);
  y=wrap("",report.hotelNote,y-4);
  y=wrap("Hotel phone",report.hotelPhone,y-2);
  y-=10;
  for(const [i,step] of report.steps.entries()) y=wrap(String(i+1),step,y)-2;
  if(preferences.length)y=wrap("Selected constraints",preferences.join(", ").replaceAll("_"," "),y-5);
  y-=10;
  for(const source of report.sources)y=wrap("",source,y,8);
  y=wrap("Flight evidence checked",checkedAt,y-5);
  if(y<410)throw Error("Approved report content exceeds the available page");
  const embedded=await doc.embedPng(png);
  page.drawImage(embedded,{x:48,y:232,width:499,height:499*360/1100});
  line(refLabel+": "+id,194,9);
  line("Evidence SHA-256: "+digest,173,8);
  return {pdf:packed(Buffer.from(await doc.save())),png:packed(png)};
}
