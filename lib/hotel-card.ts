import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
export type Brief={city:string;checkIn:string;checkOut:string;hotelA:string;hotelB:string;priority:string;budget:string};
type Source={label:string;url:string;checkedAt:string};
export type Report={pick:"A"|"B";decision:string;reason:string;tradeoff:string;nextAction:string;limits:string;sources:Source[]};
const record=(v:unknown)=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
const field=(v:unknown,min:number,max:number)=>typeof v==="string"&&v.trim().length>=min&&v.trim().length<=max&&!/[\p{Cc}\p{Cf}]/u.test(v)?v.trim():null;
function isoDay(v:unknown){
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;
 const dt=new Date(v+"T00:00:00Z");
 return Number.isFinite(dt.valueOf())&&dt.toISOString().slice(0,10)===v?v:null;
}
export function parseBrief(input:unknown,now=new Date()):Brief|null{
 const v=record(input);if(!v||Object.keys(v).length!==7)return null;
 const city=field(v.city,2,60),hotelA=field(v.hotelA,3,120),hotelB=field(v.hotelB,3,120),priority=field(v.priority,12,500),budget=field(v.budget,2,80);
 const checkIn=isoDay(v.checkIn),checkOut=isoDay(v.checkOut);
 const shanghaiDay=new Date(+now+8*3600_000).toISOString().slice(0,10);
 if(!city||!hotelA||!hotelB||hotelA.normalize("NFKC").toLowerCase()===hotelB.normalize("NFKC").toLowerCase()||
    !priority||!budget||!checkIn||!checkOut||checkIn<shanghaiDay||checkOut<=checkIn)return null;
 return {city,checkIn,checkOut,hotelA,hotelB,priority,budget};
}
export function parseReport(input:unknown,submitted:Date,now=new Date()):Report|null{
 const v=record(input);if(!v||!Array.isArray(v.sources)||v.sources.length<2||v.sources.length>5||!(v.pick==="A"||v.pick==="B"))return null;
 const decision=field(v.decision,12,200),reason=field(v.reason,12,600),tradeoff=field(v.tradeoff,12,480),nextAction=field(v.nextAction,12,480),limits=field(v.limits,12,300);
 if(!decision||!reason||!tradeoff||!nextAction||!limits||[decision,reason,tradeoff,nextAction,limits].some(x=>!/[a-z]{2,}/i.test(x)))return null;
 const sources:Source[]=[];
 for(const value of v.sources){
   const s=record(value),label=field(s?.label,3,90),url=field(s?.url,9,240),checkedAt=field(s?.checkedAt,24,24);
   if(!label||!url||!checkedAt||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(checkedAt))return null;
   const time=Date.parse(checkedAt);
   if(!Number.isFinite(time)||new Date(time).toISOString()!==checkedAt||time<Math.max(+submitted,+now-48*3600_000)||time>+now)return null;
   try{
     const u=new URL(url);
     if(u.protocol!=="https:"||u.username||u.password||u.port||!u.hostname.includes(".")||sources.some(a=>new URL(a.url).origin+new URL(a.url).pathname===u.origin+u.pathname))return null;
   }catch{return null;}
   sources.push({label,url,checkedAt});
 }
 return {pick:v.pick,decision,reason,tradeoff,nextAction,limits,sources};
}
const stateView="case when x.blocked_at is not null then 'payment_blocked' when x.late_payment_at is not null then 'payment_review' when x.id is not null and x.paid_at is null and (r.pay_by is null or r.pay_by<=now()) then 'payment_expired' when x.id is not null and x.paid_at is null then 'payment_pending' else r.state end";
const cleared="not exists (select 1 from travel_cards.hotel_payments x where x.id=r.id and (x.paid_at is null or x.blocked_at is not null or x.late_payment_at is not null))";
export const hotelSql={
 submit:`insert into travel_cards.hotel_requests(id, owner_id, brief, pay_by, ready_by) values($1,$2,$3::jsonb,$4,$5) returning id`,
 byOwner:`select r.id,${stateView} as state,r.brief,case when x.blocked_at is null and x.late_payment_at is null then r.report end as report,r.created_at,r.updated_at,r.pay_by as "payBy",r.ready_by as "readyBy"
   from travel_cards.hotel_requests r left join travel_cards.hotel_payments x on x.id=r.id where r.id=$1 and r.owner_id=$2`,
 listOwner:`select r.id,${stateView} as state,r.brief,r.created_at,r.ready_by as "readyBy" from travel_cards.hotel_requests r
   left join travel_cards.hotel_payments x on x.id=r.id where r.owner_id=$1 order by r.created_at desc limit 20`,
 listQueue:`select r.id,r.state,r.brief,r.created_at,r.updated_at,r.ready_by as "readyBy" from travel_cards.hotel_requests r where r.state in ('queued','claimed') and ${cleared} order by r.created_at limit 50`,
 byId:`select r.id,r.state,r.brief,r.created_at from travel_cards.hotel_requests r where r.id=$1 and ${cleared}`,
 claim:`update travel_cards.hotel_requests r set state='claimed',updated_at=now() where id=$1 and state='queued' and ${cleared} returning id,state,brief,created_at`,
 publish:`update travel_cards.hotel_requests r set state='ready',report=$2::jsonb,updated_at=now() where id=$1 and state='claimed' and ${cleared} returning id,state`,
};

// A payment row must exist for the operator flow. Old no-charge preview
// fixtures use hotelSql for tests only and cannot enter the paid work queue.
const verifiedPayment=(scope?:number)=>`exists (select 1 from travel_cards.hotel_payments x where x.id=r.id and x.checkout_id is not null and x.provider_order is not null and x.transaction_id is not null and x.paid_at is not null and x.blocked_at is null and x.late_payment_at is null${scope?` and ($${scope}::text is null or x.checkout_id=$${scope})`:""})`;
export const hotelOperatorSql={
 lateQueue:`select x.checkout_id as "checkoutId",x.late_payment_at as "paidAt"
   from travel_cards.hotel_payments x where x.late_payment_at is not null and x.blocked_at is null
   order by x.late_payment_at limit 50`,
 health:`select (count(*) filter(where x.paid_at is not null and x.blocked_at is null and x.late_payment_at is null and r.state<>'ready'))::int as "paidOutstanding",
    (count(*) filter(where x.paid_at is not null and x.blocked_at is null and x.notice_id is null))::int as "missingNotice",
    (count(*) filter(where x.paid_at is not null and x.blocked_at is not null))::int as "blockedPayments",
    (count(*) filter(where x.late_payment_at is not null and x.blocked_at is null))::int as "latePayments",
    min(x.paid_at) filter(where x.paid_at is not null and x.blocked_at is null and x.late_payment_at is null and r.state<>'ready') as "oldestOutstanding"
    from travel_cards.hotel_payments x join travel_cards.hotel_requests r on r.id=x.id`,
 byId:`select r.id,r.state,r.brief,r.created_at,r.updated_at from travel_cards.hotel_requests r where r.id=$1 and ${verifiedPayment(2)}`,
 listQueue:`select r.id,r.state,r.brief,r.created_at,r.updated_at,r.ready_by as "readyBy" from travel_cards.hotel_requests r where r.state in ('queued','claimed') and ${verifiedPayment()} order by r.created_at limit 50`,
 claim:`update travel_cards.hotel_requests r set state='claimed',updated_at=now() where r.id=$1 and r.state='queued' and ${verifiedPayment(2)} returning r.id,r.state,r.brief,r.created_at`,
 publish:`update travel_cards.hotel_requests r set state='ready',report=$2::jsonb,updated_at=now() where r.id=$1 and r.state='claimed' and ${verifiedPayment(3)} returning r.id,r.state`,
};
const latin=(s:string)=>s.normalize("NFKD").replace(/\p{M}/gu,"").replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[–—−]/g,"-").replace(/[^\x20-\x7E]/g,"?");
export async function renderHotelPdf(b:Brief,r:Report){
 const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica),bold=await doc.embedFont(StandardFonts.HelveticaBold);
 const pick=r.pick==="A"?b.hotelA:b.hotelB;
 doc.setTitle(latin("GoEast Hotel Decision | "+pick));doc.setSubject(r.sources.map(s=>s.url).join(" "));doc.setCreator("GoEast");
 let page=doc.addPage([595,842]),y=786;
 const ink=rgb(.09,.18,.16),accent=rgb(.02,.42,.31);
 function line(t:string,size:number,useBold:boolean,color=ink){
   if(y<60){page=doc.addPage([595,842]);y=786;}
   page.drawText(t,{x:56,y,size,font:useBold?bold:font,color});y-=size+6;
 }
 function block(t:string,size=11,useBold=false,color=ink){
   let row="";const face=useBold?bold:font;
   for(const word of latin(t).split(/\s+/)){
     if(row&&face.widthOfTextAtSize(row+" "+word,size)>480){line(row,size,useBold,color);row="";}
     let part="";
     for(const ch of word){if(face.widthOfTextAtSize(part+ch,size)>480){line(part,size,useBold,color);part="";}part+=ch;}
     if(part)row=row?row+" "+part:part;
   }
   if(row)line(row,size,useBold,color);
 }
 function section(label:string,value:string){y-=8;block(label,12,true,accent);block(value);}
 block("GOEAST  /  TRAVEL DECISION CARD",11,true,accent); y-=12;
 block("Where to stay in "+b.city,24,true);block(b.checkIn+" to "+b.checkOut+" | "+b.budget);
 section("Recommendation: "+pick,r.decision);
 section("Why it fits this trip",r.reason);
 section("When to choose "+(r.pick==="A"?b.hotelB:b.hotelA)+" instead",r.tradeoff);
 section("Before you book",r.nextAction);
 section("What was not verified",r.limits);
 r.sources.forEach((s,i)=>section("Source "+(i+1)+": "+s.label,s.checkedAt+" | "+s.url));
 return doc.save();
}
