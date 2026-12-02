import {writeFileSync} from "node:fs";
import {join} from "node:path";
import {expect,it} from "vitest";
import {checkPreviewOrderEvidence} from "../arrival-preview-order-evidence.mjs";
import {bindPreviewEvidence,checkPreviewEvidenceSettlement,currentPreviewEvidenceQuote,readPreviewEvidencePacket} from "../arrival-preview-evidence-packet.mjs";
import {checkoutMetadata} from "../arrival-order-binding.mjs";
const id="10000000-0000-4000-8000-000000000001", buyer="10000000-0000-4000-8000-000000000002";
const product="prod_6mUIh9LkfcmjyuSLmfByO", checked="2026-12-02T07:19:12Z";
const now=new Date("2026-12-02T07:20:00Z"), paymentTime=new Date("2026-12-02T07:21:00Z");
const env={...process.env,VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:"https://preview.goeast.ai",ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes"};
const cfg={mode:"test",origin:env.ARRIVAL_ORDERS_ORIGIN,product,testBuyer:buyer};
const trip={airport:"PVG",hotel:"上海国际旅游度假区万怡酒店",flight:"NH967",date:"2026-12-03",preferences:["no_mobile_data"]};
async function rehearsal(){
  const evidence=await checkPreviewOrderEvidence(trip,{clock:()=>now,lookup:async()=>({kind:"verified",flight:{
    kind:"date_specific",status:"estimated",flight:trip.flight,operatingFlight:trip.flight,origin:"HND",airport:trip.airport,date:trip.date,
    localTime:"00:36",terminal:"T2",source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt:checked,validThrough:trip.date}}})});
  const submitted={id,owner_id:buyer,version:1,state:"submitted",trip,product,subtotal:1290,currency:"USD"};
  const sealed=bindPreviewEvidence(submitted,evidence,cfg,env,now)!;
  expect(sealed).not.toBeNull();
  const row={...submitted,state:"quoted",verified:sealed.verified,quote_expires:sealed.quoteExpires,due_at:sealed.dueAt,checkout_started_at:now,checkout_id:"ch_test"};
  const checkout={id:row.checkout_id,mode:"test",request_id:id,product,status:"completed",metadata:checkoutMetadata(row,cfg),
    order:{id:"ord_test",transaction:"tran_test",product,status:"paid",type:"onetime",currency:"USD",amount:1290}};
  const tx={id:"tran_test",order:"ord_test",mode:"test",type:"payment",status:"paid",currency:"USD",amount:1290,amount_paid:1290,created_at:paymentTime.toISOString(),product};
  return {row,checkout,tx};
}
it("binds the exact server order evidence to Creem Test and the generated payload",async()=>{
  const {row,checkout,tx}=await rehearsal();
  expect(currentPreviewEvidenceQuote(row,cfg,env,now)).toBe(false);
  expect(currentPreviewEvidenceQuote(row,cfg,{...env,ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT:"yes"},now)).toBe(true);
  expect(currentPreviewEvidenceQuote(row,cfg,{...env,ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT:"yes"},new Date(row.quote_expires))).toBe(false);
  expect(checkout.metadata.arrival_evidence_sha256).toMatch(/^[0-9a-f]{64}$/);
  const settled=checkPreviewEvidenceSettlement(row,checkout,tx,cfg,env)!;
  const payload=readPreviewEvidencePacket(id,structuredClone(settled),env)!;
  expect(payload.facts).toMatchObject({flight:"NH967",localTime:"00:36",terminal:"T2",
    cnAddress:"上海市浦东新区秀浦路3999弄17号",pickupId:"pvg-t2-door-26"});
  expect(payload.digest).toBe(checkout.metadata.arrival_evidence_sha256);
});
it("rejects a wrong digest, modified trip or facts and refund; never renders a verified late charge",async()=>{
  const {row,checkout,tx}=await rehearsal();
  expect(checkPreviewEvidenceSettlement(row,{...checkout,metadata:{...checkout.metadata,arrival_evidence_sha256:"0".repeat(64)}},tx,cfg,env)).toBeNull();
  expect(checkPreviewEvidenceSettlement({...row,trip:{...row.trip,flight:"NH999"}},checkout,tx,cfg,env)).toBeNull();
  // Settlement recognition preserves authoritative late payment for a hold;
  // the receipt is not usable by the renderer because the quote had expired.
  const late=checkPreviewEvidenceSettlement(row,checkout,{...tx,created_at:"2026-12-02T07:41:00Z"},cfg,env);
  expect(late?.payment.paidAt).toBe("2026-12-02T07:41:00.000Z");
  expect(readPreviewEvidencePacket(id,late,env)).toBeNull();
  expect(checkPreviewEvidenceSettlement(row,checkout,{...tx,refunded_amount:1290},cfg,env)).toBeNull();
  expect(checkPreviewEvidenceSettlement(row,checkout,tx,cfg,{...env,VERCEL_ENV:"production"})).toBeNull();
  const settled=checkPreviewEvidenceSettlement(row,checkout,tx,cfg,env)!;
  expect(readPreviewEvidencePacket("20000000-0000-4000-8000-000000000001",settled,env)).toBeNull();
  expect(readPreviewEvidencePacket(id,{...settled,evidence:{...settled.evidence,facts:{...settled.evidence.facts,localTime:"01:00"}}},env)).toBeNull();
});

it("renders a real PDF and legible PNG only after the exact Test settlement matches",async()=>{
  const {renderVercelArrivalBoundPreview}=await import("../arrival-vercel-renderer.mjs");
  const {PDFDocument}=await import("pdf-lib");
  const {row,checkout,tx}=await rehearsal();
  const settled=checkPreviewEvidenceSettlement(row,checkout,tx,cfg,env);
  const files=await renderVercelArrivalBoundPreview(id,{env,bound:settled});
  expect((await PDFDocument.load(files.pdf.data)).getPageCount()).toBe(1);
  expect(files.pdf.data.subarray(0,5).toString()).toBe("%PDF-");
  expect(files.png.data.readUInt32BE(16)).toBe(1100);
  expect(files.png.data.length).toBeGreaterThan(5000);
  if(process.env.GOEAST_ARTIFACT_QA_DIR){
    writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"arrival-test.pdf"),files.pdf.data);
    writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"arrival-test.png"),files.png.data);
  }
  await expect(renderVercelArrivalBoundPreview(id,{env,bound:null})).rejects.toThrow();
});

it("queues exactly one immutable evidence job under the existing runtime role and removes it on revocation",async()=>{
  const {PGlite}=await import("@electric-sql/pglite");
  const {readFileSync}=await import("node:fs");
  const {applyArrivalPayment}=await import("../arrival-auto-payment-commit.mjs");
  const {row,checkout,tx}=await rehearsal();
  const db=new PGlite();
  try{
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE goeast_arrival_orders_runtime;");
    for(const file of ["arrival-orders/install.sql","arrival-autodelivery-preview/install.sql","arrival-autodelivery-preview/reader.sql","arrival-autodelivery-preview/payment-bridge.sql","arrival-autodelivery-preview/worker.sql","arrival-autodelivery-preview/payment-poll.sql","arrival-autodelivery-preview/evidence-settlement.sql"])
      await db.exec(readFileSync("supabase/"+file,"utf8"));
    await db.query(`insert into arrival_orders.orders (id,owner_id,trip,product,subtotal,currency,terms_version,state,verified,quote_expires,due_at,checkout_started_at,checkout_id,checkout_url)
      values ($1,$2,$3,$4,1290,'USD','test','quoted',$5,$6,$7,$8,$9,'https://example.test/qa')`,
      [id,buyer,trip,product,row.verified,row.quote_expires,row.due_at,row.checkout_started_at,row.checkout_id]);
    await db.exec("BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime");
    expect(await applyArrivalPayment(db,cfg,row,tx.id,checkout,tx,true,true,false,env)).toBe(true);
    expect(await applyArrivalPayment(db,cfg,row,tx.id,checkout,tx,true,false,false,env)).toBe(false);
    await db.exec("COMMIT");
    expect((await db.query("select order_id,qa_trip->'evidence'->>'digest' as digest from arrival_auto_preview.jobs")).rows)
      .toEqual([{order_id:id,digest:checkout.metadata.arrival_evidence_sha256}]);
    await db.exec(`update arrival_orders.orders set state='revoked' where id='${id}'`);
    expect((await db.query("select order_id from arrival_auto_preview.jobs")).rows).toEqual([]);
    const acl=await db.query("select has_function_privilege('authenticated','arrival_auto_preview.enqueue_evidence_settlement(uuid,text)','execute') as auth");
    expect(acl.rows).toEqual([{auth:false}]);
  }finally{await db.close();}
},20000);

it("cannot seal an identified CAN property without a qualified route and renderer",()=>{
  const canTrip={...trip,airport:"CAN",hotel:"Hilton Guangzhou Baiyun Airport",flight:"NH923"};
  const row={id,owner_id:buyer,version:1,state:"submitted",trip:canTrip,product,subtotal:1290,currency:"USD"};
  const unqualifiedEvidence={state:"evidence_verified",
    arrival:{terminal:"T3",localTime:"13:50",checkedAt:checked},
    hotel:{branchId:"hilton-canyphi",name:"广州白云机场希尔顿酒店",cnAddress:"广州市白云区云旅街18号"},
    transport:{pickupId:"can-t3-door-75"},
    sources:{hotel:"https://www.hilton.com/en/hotels/canyphi-hilton-guangzhou-baiyun-airport/hotel-location/",
      transport:"https://guangzhoubaiyun.gz-cmc.com/pages/2026/01/26/7b315e2a91734beb942729eefb9173d0.html"}};
  expect(bindPreviewEvidence(row,unqualifiedEvidence,cfg,env,now)).toBeNull();
});

it("holds the daytime Beijing route for Preview evidence only, including with settlement enabled",async()=>{
  const at=new Date("2026-12-02T13:53:00Z");
  const trip={airport:"PEK",hotel:"Hilton Beijing Capital Airport",flight:"NH961",date:"2026-12-04",preferences:[]};
  const outcome=await checkPreviewOrderEvidence(trip,{clock:()=>at,lookup:async()=>({kind:"verified",flight:{
    kind:"date_specific",status:"estimated",flight:"NH961",operatingFlight:"NH961",origin:"HND",airport:"PEK",
    date:trip.date,localTime:"12:15",terminal:"T3",source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt:at.toISOString(),validThrough:trip.date}
  }})});
  expect(outcome.state).toBe("evidence_verified");
  expect(bindPreviewEvidence({id,owner_id:buyer,version:1,state:"submitted",trip,product},outcome,cfg,{...env,ARRIVAL_AUTO_PREVIEW_REAL_SETTLEMENT:"yes"},at)).toBeNull();
});
