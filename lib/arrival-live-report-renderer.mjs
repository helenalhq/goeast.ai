import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Resvg } from "@resvg/resvg-js";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import latinFont from "./arrival-report-fonts/dejavu.mjs";
import {isId} from "./arrival-order-binding.mjs";
const boundFonts={"noto-shatr":()=>import("./arrival-report-fonts/noto-shatr.mjs"),"noto-bjscahi":()=>import("./arrival-report-fonts/noto-bjscahi.mjs"),"noto-guhgh":()=>import("./arrival-report-fonts/noto-guhgh.mjs"),"noto-b7l0":()=>import("./arrival-report-fonts/noto-b7l0.mjs"),"noto-ctuta":()=>import("./arrival-report-fonts/noto-ctuta.mjs")};

/** Render only verified, order-bound presentation data from the internal worker. */
export async function renderLiveArrivalReport(job,report){
  const {id,trip:{preferences},verified:{automaticDelivery:{evidenceDigest:digest,evidence:{flightCheckedAt:checkedAt}}}}=job;
  if(!isId(id))throw Error("Missing arrival order");
  const title="GoEast Arrival Check";
  if(!report||!Object.hasOwn(boundFonts,report.font))throw Error("No approved report format for the bound airport and hotel");
  const {default:hotelFont}=await boundFonts[report.font]();
  const escape=text=>text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="360" viewBox="0 0 1100 360">
    <rect width="1100" height="360" fill="#edf5f2"/>
    <rect width="14" height="360" fill="#006458"/>
    <text x="48" y="70" font-family="DejaVu Sans" font-size="27" fill="#006458">GOEAST / OFFLINE ADDRESS CARD</text>
    <text x="48" y="147" font-family="Noto Sans CJK SC" font-size="49" fill="#132f31">${escape(report.cnName)}</text>
    <text x="48" y="226" font-family="Noto Sans CJK SC" font-size="45" fill="#132f31">${escape(report.cnAddress)}</text>
    <text x="48" y="296" font-family="DejaVu Sans" font-size="24" fill="#132f31">Show this address to your driver.</text>
  </svg>`;
  const dir=await mkdtemp(join(tmpdir(),"goeast-arrival-render-"));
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
  line("YOUR AIRPORT-TO-HOTEL PLAN",749,14,bold);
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
  line("Order: "+id,194,9);
  line("Evidence SHA-256: "+digest,173,8);
  return {pdf:Buffer.from(await doc.save()),png};
}
