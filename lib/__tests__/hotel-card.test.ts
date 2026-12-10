import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PDFDocument } from "pdf-lib";
import { expect, test } from "vitest";
import { parseBrief, parseReport, renderHotelPdf, hotelSql as sql } from "../hotel-card";
const buyer = "98dbb8aa-663b-4972-b37b-da3b5eae68b0";
const other = "90dd2a07-01b8-444a-9046-24eca483bd12";
const id = "7e0fd212-c5ad-427f-a7d3-051af64126bc";
const submitted = new Date("2026-12-08T08:40:00Z");
const now=new Date("2026-12-08T09:00:00Z");
const brief = {city:"Shanghai", checkIn:"2027-01-13",checkOut:"2027-01-16",hotelA:"The Peninsula Shanghai",hotelB:"W Shanghai - The Bund",priority:"Walkable daytime sightseeing. Quiet room preferred.",budget:"USD 400 per night"};
const src=(label:string,url:string)=>({label,url,checkedAt:now.toISOString()});
const report={pick:"B" as const,decision:"Choose B if your room quote and cancellation terms work.",reason:"The neighborhood better fits the supplied trip brief.",tradeoff:"A is the fallback if your quote for B exceeds your budget.",nextAction:"Compare the same room rate with taxes and cancellation included.",limits:"No live rate or availability checked.",sources:[src("Hotel B official","https://www.marriott.com/en-us/hotels/shawh-w-shanghai-the-bund/overview/"),src("Hotel A official","https://www.peninsula.com/en/shanghai/5-star-luxury-hotel-bund")]};

test("brief uses dates and two distinct named options, with no payment data",()=>{
 expect(parseBrief(brief,now)).toEqual(brief);
 expect(parseBrief({...brief,hotelB:" the peninsula shanghai "},now)).toBeNull();
 expect(parseBrief({...brief,checkIn:"2027-02-30"},now)).toBeNull();
 expect(parseBrief({...brief,checkIn:"2026-12-07"},now)).toBeNull();
 expect(parseBrief({...brief,checkOut:brief.checkIn},now)).toBeNull();
 expect(parseBrief({...brief,payment:"paid"},now)).toBeNull();
});

test("structured answer needs two different URLs checked after brief submission",()=>{
 expect(parseReport(report,submitted,now)).toEqual(report);
 expect(parseReport({...report,sources:[report.sources[0],report.sources[0]]},submitted,now)).toBeNull();
 expect(parseReport({...report,sources:[report.sources[0],{...report.sources[1],checkedAt:"2026-12-07T08:30:00Z"}]},submitted,now)).toBeNull();
 expect(parseReport({...report,sources:[report.sources[0],{...report.sources[1],url:"http://localhost"}]},submitted,now)).toBeNull();
 expect(parseReport({...report,pick:"C"},submitted,now)).toBeNull();
});

test("an uploaded brief produces a real PDF with a chosen hotel and evidence",async()=>{
 const data=await renderHotelPdf(brief,report);
 const pdf=await PDFDocument.load(data);
 expect(pdf.getTitle()).toContain(brief.hotelB);
 expect(pdf.getPageCount()).toBeGreaterThan(0);
 expect(pdf.getSubject()).toContain(report.sources[0].url);
});

test("runtime persists the brief, atomically claims once and exposes only owner's ready report",async()=>{
 const db=new PGlite();
 try {
  await db.exec("create role goeast_arrival_orders_runtime; create role anon; create role authenticated;");
  await db.exec(readFileSync("supabase/travel-cards/install-preview.sql","utf8"));
  await db.exec(readFileSync("supabase/travel-cards/hotel-payments-preview.sql","utf8"));
  await db.exec(readFileSync("supabase/travel-cards/add-hotel-order-window.sql","utf8"));
  await db.query("set role goeast_arrival_orders_runtime");
  const insert=await db.query(sql.submit,[id,buyer,JSON.stringify(brief),new Date(Date.now()+1800000),new Date(Date.now()+43200000)]);
  expect(insert.rows).toEqual([{id}]);
  expect((await db.query(sql.byOwner,[id,other])).rows).toHaveLength(0);
  expect((await db.query(sql.byOwner,[id,buyer])).rows[0]).toMatchObject({state:"queued",report:null});
  expect((await db.query(sql.publish,[id,JSON.stringify(report)])).rows).toHaveLength(0);
  expect((await db.query(sql.claim,[id])).rows).toHaveLength(1);
  expect((await db.query(sql.claim,[id])).rows).toHaveLength(0);
  expect((await db.query(sql.publish,[id,JSON.stringify(report)])).rows).toHaveLength(1);
  expect((await db.query(sql.publish,[id,JSON.stringify(report)])).rows).toHaveLength(0);
  expect((await db.query(sql.byOwner,[id,buyer])).rows[0]).toMatchObject({state:"ready",report});
 } finally {await db.close();}
},20_000);
test("a paid-mode request stays out of the queue and cannot publish until verified; refunds remove access",async()=>{
 const db=new PGlite();
 try{
  await db.exec("create role goeast_arrival_orders_runtime; create role anon; create role authenticated;");
  for(const file of ["install-preview.sql","hotel-payments-preview.sql","add-hotel-order-window.sql"])await db.exec(readFileSync("supabase/travel-cards/"+file,"utf8"));
  await db.query("set role goeast_arrival_orders_runtime");
  await db.query("with request as ("+sql.submit+") insert into travel_cards.hotel_payments(id) select id from request",[id,buyer,JSON.stringify(brief),new Date(Date.now()+1800000),new Date(Date.now()+43200000)]);
  expect((await db.query(sql.byOwner,[id,buyer])).rows[0]).toMatchObject({state:"payment_pending",report:null});
  expect((await db.query(sql.byOwner,[id,other])).rows).toHaveLength(0);
  expect((await db.query(sql.claim,[id])).rows).toHaveLength(0);
  expect((await db.query(sql.listQueue)).rows).toHaveLength(0);
  await db.query("update travel_cards.hotel_payments set checkout_id='ch_one',checkout_url='url',provider_order='ord_one',transaction_id='tran_one',paid_at=now() where id=$1",[id]);
  expect((await db.query(sql.claim,[id])).rows).toHaveLength(1);
  expect((await db.query(sql.publish,[id,JSON.stringify(report)])).rows).toHaveLength(1);
  await db.query("update travel_cards.hotel_payments set blocked_at=now() where id=$1",[id]);
  expect((await db.query(sql.byOwner,[id,buyer])).rows[0]).toMatchObject({state:"payment_blocked",report:null});
 }finally {await db.close();}
},20_000);
