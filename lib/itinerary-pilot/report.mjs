import { PDFDocument, PDFName, PDFString, StandardFonts, rgb } from "pdf-lib";

import { renderBookingWindow } from "./rail-booking.mjs";

const ink=rgb(.07,.16,.19), muted=rgb(.28,.35,.40), forest=rgb(.04,.37,.32);
const printable = (s) => {
 const displayed=s.replace(/[\u2010-\u2015]/g,"-").replace(/[\u2018\u2019]/g,"'").replace(/[\u201C\u201D]/g,'"');
 if (/[^\x20-\x7E]/.test(displayed)) throw new Error("Pilot report requires an explicit English rendering, never placeholder glyphs");
 return displayed;
};
export async function renderItinerary(quote,today,{customerCopy=false}={}) {
 const pdf=await PDFDocument.create();
 pdf.setTitle(customerCopy?"GoEast | China Itinerary Review":"GoEast | China Itinerary Check - validation copy");
 const regular=await pdf.embedFont(StandardFonts.Helvetica),bold=await pdf.embedFont(StandardFonts.HelveticaBold);
 const w=595,h=842,left=52,width=w-left*2;
 let page,y,number=0;
 function next(){
  page=pdf.addPage([w,h]);number++;
  page.drawRectangle({x:0,y:h-10,width:w,height:10,color:forest});
  page.drawText("GOEAST / CHINA ITINERARY CHECK",{x:left,y:h-37,font:bold,color:forest,size:9});
  page.drawText(customerCopy?"PERSONAL REVIEW | NOT A TICKET OR RESERVATION":"INTERNAL VALIDATION SAMPLE | NO BOOKING OR PAYMENT",{x:left,y:30,font:bold,color:muted,size:8});
  page.drawText(String(number),{x:w-left-8,y:30,font:regular,color:muted,size:9});
  y=h-66;
 }
 function para(input,{size=10.5,font=regular,color=ink,url,gap=6}={}){
  const clean=printable(input);const lines=[];let line="";
  const append=(str)=>{if(font.widthOfTextAtSize(str,size)<=width){line=str;return true;}return false;};
  for(const word of clean.split(/\s+/)){
   if(append(line?line+" "+word:word))continue;
   if(line){lines.push(line);line="";}
   if(append(word))continue;
   for(const char of word){if(!append(line+char)){lines.push(line);line=char;}}
  }
  if(line)lines.push(line);
  if(y-(lines.length-1)*(size+5)<63&&lines.length<32)next();
  for(const l of lines){
   if(y<63)next();
   page.drawText(l,{x:left,y,size,font,color});
   if(url){
    const rect=[left,y-2,left+font.widthOfTextAtSize(l,size),y+size];
    const link=pdf.context.register(pdf.context.obj({Type:"Annot",Subtype:"Link",Rect:rect,Border:[0,0,0],A:{Type:"Action",S:"URI",URI:PDFString.of(url)}}));
    const annotations=page.node.Annots();
    if(annotations)annotations.push(link); else page.node.set(PDFName.of("Annots"),pdf.context.obj([link]));
   }
   y-=size+5;
  }
  y-=gap;
 }
 const block=(title)=>{if(y<143)next();y-=9;para(title,{size:15,font:bold,color:forest});};
 const d=quote.draft;
 const indexed=new Map(d.sources.map((s,i)=>[s.id,i+1]));
 const refs=(ids)=>ids.map(id=>indexed.get(id)).map(i=>"["+i+"]").join(" ");
 next();
 para("Your China trip, revised",{size:27,font:bold,gap:8});
 para(quote.brief.start+" to "+quote.brief.end+" | "+d.stays.length+" overnight stops | Checked "+today,{size:10,font:bold,color:muted});
 para(d.summary,{size:12});
 para("Planning copy. No tickets, live seats, or boarding guarantees. Verify the actual stations and times with the operator.",{size:9,color:muted,gap:3});
 block("1 / Overnight plan");
 for(const s of d.stays)para(s.from+" to "+s.to+" | "+s.city+" - "+s.why);
 for(const x of d.dropped)para("Removed or deferred: "+x.city+" - "+x.reason);
 if(d.fixed.length){
  block("2 / Bookings to keep");
  for(const x of d.fixed)para(x.action);
 }
 block("Transfers / what to book and when");
 for(const l of d.legs){
  if(y<163)next();
  para(l.date+" | "+l.from+" to "+l.to+" | "+l.mode,{font:bold,gap:2});
  para(l.fromStation+" -> "+l.toStation+" "+refs(l.sourceIds),{gap:3});
  para(l.status==="route_only"?"Route only, not a dated departure. Recheck "+l.verifyOn+".":l.service+" was listed for this date. Availability can change.",{color:muted,gap:3});
  const reservation=renderBookingWindow(l);
  if(reservation)para(reservation+" "+refs([l.reservationSourceId]),{color:muted,gap:3});
  para(l.action+" Backup: "+l.backup);
 }
 block("Daily pacing");
 for(const day of d.days)para(day.date+" | "+day.city+" - "+day.plan,{gap:4});
 block("Booking checklist");
 for(const b of d.bookings)para(b.date+" | "+b.task+" "+refs(b.sourceIds));
 block("Sources");
 for(const s of d.sources)para("["+indexed.get(s.id)+"] "+s.title+" (checked "+s.checkedOn+")",{color:forest,url:s.url});
 return pdf.save();
}
