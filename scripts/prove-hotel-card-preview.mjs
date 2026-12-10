// No credentials and no network: replay one fictional buyer through a real, in-memory Postgres engine.
// Generate a rendered deliverable from the saved report (not from the marketing sample).
import { readFileSync, writeFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { hotelSql as sql, parseBrief, parseReport, renderHotelPdf } from "../lib/hotel-card.ts";
import assert from "node:assert/strict";
const db=new PGlite();
try{
 await db.exec("create role goeast_arrival_orders_runtime; create role anon; create role authenticated;");
 await db.exec(readFileSync(new URL("../supabase/travel-cards/install-preview.sql",import.meta.url),"utf8"));
 await db.exec(readFileSync(new URL("../supabase/travel-cards/hotel-payments-preview.sql",import.meta.url),"utf8"));
 await db.exec(readFileSync(new URL("../supabase/travel-cards/add-hotel-order-window.sql",import.meta.url),"utf8"));
 await db.query("set role goeast_arrival_orders_runtime");
 const t=new Date("2026-12-08T08:50:00.000Z"), fresh=new Date("2026-12-08T08:51:00.000Z");
 const buyer="1e7c0fe0-63cb-44f1-a954-37017c648693",id="a24c68d2-c4f1-428d-9488-7a58e4afdd94";
 const brief=parseBrief({city:"Shanghai",checkIn:"2027-01-13",checkOut:"2027-01-16",hotelA:"The Peninsula Shanghai",
   hotelB:"W Shanghai - The Bund",budget:"USD 400 per night all-in",
   priority:"Two adults. Dinner near East Nanjing Road twice. One North Bund walk. Prefer walking back after dinner."},t);
 assert.ok(brief);
 await db.query(sql.submit,[id,buyer,JSON.stringify(brief),null,null]);
 const one=async(query,args)=>(await db.query(query,args)).rows[0];
 assert.equal((await one(sql.byOwner,[id,buyer])).state,"queued");
 assert.equal((await one(sql.claim,[id])).state,"claimed");
 assert.equal(await one(sql.claim,[id]),undefined);
 const source=(label,url)=>({label,url,checkedAt:fresh.toISOString()});
 const report=parseReport({pick:"A",
   decision:"If both rooms fit your all-in budget, book The Peninsula Shanghai for this trip.",
   reason:"The Peninsula is on the historic Bund at 32 Zhongshan Dong Yi Road. Shanghai's visitor guide puts East Nanjing Road and the historic Bund on the same walking route. Base yourself here for the two dinner evenings, and make the single North Bund visit its own outing.",
   tradeoff:"Choose W Shanghai instead if it meets your all-in cap and The Peninsula does not, or if your main plans move to the North Bund. Marriott lists No. 66 Lvshun Road and International Cruise Terminal Station. Confirm the exact route from your restaurant if you choose W; do not assume the two Bund addresses are interchangeable.",
   nextAction:"Quote both hotels for January 13-16 for two adults. Compare the final nightly cost including tax and fees against USD 400, the room type and the local cancellation deadline. If both exceed the cap, book neither and shortlist a third property near East Nanjing Road.",
   limits:"No room price, availability, quiet-room assignment or exact walk time was verified. This is a location decision, not a booking or a guarantee.",
   sources:[
    source("The Peninsula Shanghai: historic Bund address","https://www.peninsula.com/en/shanghai/5-star-luxury-hotel-bund"),
    source("Marriott: W Shanghai address and nearest metro","https://www.marriott.com/en-us/hotels/shawh-w-shanghai-the-bund/overview/"),
    source("Shanghai government: East Nanjing Road and Bund route","https://english.shanghai.gov.cn/en-FAQs-StudyinShanghai/20251124/9f1658ae899240d19c52784bddfed782.html"),
   ]},t,fresh);
 assert.ok(report);
 assert.equal((await one(sql.publish,[id,JSON.stringify(report)])).state,"ready");
 const result=await one(sql.byOwner,[id,buyer]);
 assert.equal(result.report.pick,"A");
 assert.equal(await one(sql.byOwner,[id,"98dbb8aa-663b-4972-b37b-da3b5eae68b0"]),undefined);
 assert.equal(await one(sql.publish,[id,JSON.stringify(report)]),undefined);
 const out=process.argv[2];
 assert.ok(out,"Pass a destination PDF path");
 writeFileSync(out,await renderHotelPdf(result.brief,result.report));
 console.log("Queued > claimed > ready > private PDF; duplicate claim/publish and cross-buyer read rejected.");
}finally{await db.close();}
