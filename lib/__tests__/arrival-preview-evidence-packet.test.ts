import {writeFileSync} from "node:fs";
import {join} from "node:path";
import {expect,it} from "vitest";
import {checkPreviewOrderEvidence} from "../arrival-preview-order-evidence.mjs";
import {bindPreviewEvidence,checkPreviewEvidenceSettlement,currentPreviewEvidenceQuote,readPreviewEvidencePacket} from "../arrival-preview-evidence-packet.mjs";
import {checkoutMetadata} from "../arrival-order-binding.mjs";
import {sql} from "../arrival-order-sql.mjs";
const id="10000000-0000-4000-8000-000000000001", buyer="10000000-0000-4000-8000-000000000002";
const product="prod_6mUIh9LkfcmjyuSLmfByO", checked="2026-12-02T07:19:12Z";
const now=new Date("2026-12-02T07:20:00Z");
const env={...process.env,VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:"https://preview.goeast.ai",ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes"};
const cfg={mode:"test",origin:env.ARRIVAL_ORDERS_ORIGIN,product,testBuyer:buyer};
const trip={airport:"PVG",hotel:"上海国际旅游度假区万怡酒店",flight:"NH967",date:"2026-12-03",preferences:["no_mobile_data"]};
const pekTrip={airport:"PEK",hotel:"Hilton Beijing Capital Airport",flight:"NH961",date:"2026-12-04",preferences:[]};
const baseNow=now, baseTrip=trip, baseChecked=checked;
const canTrip={airport:"CAN",hotel:"Crowne Plaza Guangzhou Huadu",flight:"NH923",date:"2026-12-04",preferences:[]};
const ckgTrip={airport:"CKG",hotel:"ibis Chongqing Jiangbei Airport Shuanglong Avenue Hotel",flight:"SQ818",date:"2026-12-04",preferences:[]};
const tfuTrip={airport:"TFU",hotel:"Holiday Inn Express Chengdu Tianfu Airport Zone",flight:"SQ846",date:"2026-12-04",preferences:[]};
async function rehearsal(city: boolean | "CAN" | "CKG" | "TFU" = false){
  const can=city==="CAN", ckg=city==="CKG", tfu=city==="TFU", beijing=city===true;
  const trip=tfu?tfuTrip:ckg?ckgTrip:can?canTrip:beijing?pekTrip:baseTrip;
  const now=tfu?new Date("2026-12-03T06:40:00Z"):ckg?new Date("2026-12-03T06:20:00Z"):can?new Date("2026-12-03T05:31:00Z"):beijing?new Date("2026-12-02T13:53:00Z"):baseNow;
  const checked=can||ckg||tfu||beijing?now.toISOString():baseChecked;
  const paymentTime=new Date(+now+60_000);
  const evidence=await checkPreviewOrderEvidence(trip,{clock:()=>now,lookup:async()=>({kind:"verified",flight:{
    kind:"date_specific",status:"estimated",flight:trip.flight,operatingFlight:trip.flight,origin:ckg||tfu?"SIN":"HND",airport:trip.airport,date:trip.date,
    localTime:tfu?"06:55":ckg?"13:15":can?"13:50":beijing?"12:15":"00:36",terminal:tfu?"T1":can||ckg||beijing?"T3":"T2",source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt:checked,validThrough:trip.date}}})});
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

it.each([[false,false],[true,true],["CAN",false],["CAN",true],["CKG",true],["TFU",true]] as const)(
  "queues only one immutable evidence job and revokes it (case %s; physical render %s)",async(city,physicalRender)=>{
  const can=city==="CAN", ckg=city==="CKG", tfu=city==="TFU", beijing=city===true;
  const {PGlite}=await import("@electric-sql/pglite");
  const {readFileSync}=await import("node:fs");
  const {applyArrivalPayment}=await import("../arrival-auto-payment-commit.mjs");
  const {row,checkout,tx}=await rehearsal(city);
  const db=new PGlite();
  try{
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE goeast_arrival_orders_runtime;");
    for(const file of ["arrival-orders/install.sql","arrival-orders/five-city-airports.sql","arrival-autodelivery-preview/install.sql","arrival-autodelivery-preview/reader.sql","arrival-autodelivery-preview/payment-bridge.sql","arrival-autodelivery-preview/worker.sql","arrival-autodelivery-preview/payment-poll.sql","arrival-autodelivery-preview/evidence-settlement.sql"])
      await db.exec(readFileSync("supabase/"+file,"utf8"));
    if(beijing||can||ckg||tfu){
      expect((await db.query("select to_regprocedure('arrival_auto_preview.evidence_route_supported(jsonb,jsonb)') is not null as ready")).rows).toEqual([{ready:false}]);
      await db.exec(readFileSync("supabase/arrival-autodelivery-preview/evidence-settlement-pek-v2.sql","utf8"));
      if(can){
        await db.exec(readFileSync("supabase/arrival-autodelivery-preview/evidence-settlement-can-v3.sql","utf8"));
        const check=(trip:any,verified:any)=>db.query("select arrival_auto_preview.evidence_route_supported($1,$2) as allowed",[trip,verified]);
        expect((await check(row.trip,row.verified)).rows).toEqual([{allowed:true}]);
        for(const changed of [{flight:"NH924"},{airport:"CKG"},{hotel:"Hilton Guangzhou Baiyun Airport"},{date:"2026-12-05"}]){
          expect((await check({...row.trip,...changed},row.verified)).rows).toEqual([{allowed:false}]);
        }
        for(const changed of [{terminal:"T2"},{localTime:"20:00"},{pickupId:"can-t3-domestic"},{cnAddress:"different address"},{checkedAt:"2026-12-01T12:00:00Z"}]){
          const seal=row.verified.arrivalEvidence;
          expect((await check(row.trip,{...row.verified,...(changed.localTime?{localTime:changed.localTime}:{}),
            arrivalEvidence:{...seal,facts:{...seal.facts,...changed}}})).rows).toEqual([{allowed:false}]);
        }
      }
      if(ckg){
        await db.exec(readFileSync("supabase/arrival-autodelivery-preview/evidence-settlement-can-v3.sql","utf8"));
        await db.exec(readFileSync("supabase/arrival-autodelivery-preview/evidence-settlement-ckg-v4.sql","utf8"));
        const check=(trip:any,seal:any)=>db.query("select arrival_auto_preview.evidence_route_supported($1,$2) as allowed",[trip,seal]);
        expect((await check(row.trip,row.verified)).rows).toEqual([{allowed:true}]);
        for(const bad of [{flight:"SQ819"},{hotel:"宜必思重庆江北国际机场酒店"},{date:"2026-12-05"}])
          expect((await check({...row.trip,...bad},row.verified)).rows).toEqual([{allowed:false}]);
        const seal=row.verified.arrivalEvidence;
        for(const bad of [{terminal:"T2"},{localTime:"16:00"},{cnAddress:"兰馨大道77号"},{checkedAt:"2026-12-02T12:00:00Z"}]){
          expect((await check(row.trip,{...row.verified,...(bad.localTime?{localTime:bad.localTime}:{}),
            arrivalEvidence:{...seal,facts:{...seal.facts,...bad}}})).rows).toEqual([{allowed:false}]);
        }
      }
      if(tfu){
        for(const f of ["evidence-settlement-can-v3.sql","evidence-settlement-ckg-v4.sql","evidence-settlement-tfu-v5.sql"])
          await db.exec(readFileSync("supabase/arrival-autodelivery-preview/"+f,"utf8"));
        const check=(trip:any,seal:any)=>db.query("select arrival_auto_preview.evidence_route_supported($1,$2) as allowed",[trip,seal]);
        expect((await check(row.trip,row.verified)).rows).toEqual([{allowed:true}]);
        for(const bad of [{flight:"SQ848"},{hotel:"天府空港云享酒店"},{airport:"CTU"},{date:"2026-12-05"}])
          expect((await check({...row.trip,...bad},row.verified)).rows).toEqual([{allowed:false}]);
        const seal=row.verified.arrivalEvidence;
        for(const bad of [{terminal:"T2"},{localTime:"16:00"},{cnAddress:"云悦路1号"},{checkedAt:"2026-12-02T12:00:00Z"}]){
          expect((await check(row.trip,{...row.verified,...(bad.localTime?{localTime:bad.localTime}:{}),
            arrivalEvidence:{...seal,facts:{...seal.facts,...bad}}})).rows).toEqual([{allowed:false}]);
        }
      }
      for(const mismatch of [{airport:"PKX"},{terminal:"T2"},{localTime:"16:30"},{hotelBranchId:"marriott-shatr"},{date:"2026-12-05"}]){
        const seal=row.verified.arrivalEvidence;
        const bad={...row.verified,arrivalEvidence:{...seal,facts:{...seal.facts,...mismatch}}};
        expect((await db.query("select arrival_auto_preview.evidence_route_supported($1,$2) as allowed",[row.trip,bad])).rows).toEqual([{allowed:false}]);
      }
    }
    await db.query(`insert into arrival_orders.orders (id,owner_id,trip,product,subtotal,currency,terms_version,state,verified,quote_expires,due_at,checkout_started_at,checkout_id,checkout_url)
      values ($1,$2,$3,$4,1290,'USD','test','quoted',$5,$6,$7,$8,$9,'https://example.test/qa')`,
      [id,buyer,row.trip,product,row.verified,row.quote_expires,row.due_at,row.checkout_started_at,row.checkout_id]);
    if(beijing||can||ckg||tfu){
      await db.query("update arrival_orders.orders set checkout_id=null, checkout_url=null, quote_expires=now()+interval '10 minutes', due_at=now()+interval '40 minutes' where id=$1",[id]);
      await db.exec("BEGIN");
      await db.query("select set_config('arrival_auto_preview.qa_buyer',$1,true)",[buyer]);
      await db.query("update arrival_orders.orders set checkout_id=$2, checkout_url='https://example.test/qa' where id=$1",[id,row.checkout_id]);
      await db.exec("COMMIT");
      expect((await db.query("select order_id from arrival_auto_preview.checkout_probes")).rows).toEqual([{order_id:id}]);
      await db.query("update arrival_orders.orders set quote_expires=$2, due_at=$3 where id=$1",[id,row.quote_expires,row.due_at]);
      expect((await db.query("select has_function_privilege('authenticated','arrival_auto_preview.evidence_route_supported(jsonb,jsonb)','execute') as auth")).rows).toEqual([{auth:false}]);
    }
    await db.exec("BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime");
    expect(await applyArrivalPayment(db,cfg,row,tx.id,checkout,tx,true,true,false,env)).toBe(true);
    expect(await applyArrivalPayment(db,cfg,row,tx.id,checkout,tx,true,false,false,env)).toBe(false);
    await db.exec("COMMIT");
    expect((await db.query("select order_id,qa_trip->'evidence'->>'digest' as digest from arrival_auto_preview.jobs")).rows)
      .toEqual([{order_id:id,digest:checkout.metadata.arrival_evidence_sha256}]);
    const {ArrivalDelivery}=await import("../arrival-auto-delivery.mjs");
    const delivery=new ArrivalDelivery(db,"preview");
    let files;
    if(physicalRender){
      const {renderVercelArrivalBoundPreview}=await import("../arrival-vercel-renderer.mjs");
      const clock=new Date(Date.parse(tx.created_at)+30_000);
      await db.exec("SET ROLE goeast_arrival_preview_worker");
      const claim=await delivery.claim(clock,id);
      expect(claim).not.toBeNull();
      const bound=await delivery.readSettledQATrip(id);
      files=await renderVercelArrivalBoundPreview(id,{env,bound});
      if(can){
        expect(bound?.evidence.facts).toMatchObject({airport:"CAN",terminal:"T3",flight:"NH923",localTime:"13:50",
          cnAddress:"广东省广州市花都区迎宾大道189号",pickupId:"can-t3-intl-door-75-short-taxi"});
        expect(files.png.data.readUInt32BE(16)).toBe(1100);
        expect(files.pdf.data.subarray(0,5).toString()).toBe("%PDF-");
        if(process.env.GOEAST_ARTIFACT_QA_DIR){
          writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"can-preview.pdf"),files.pdf.data);
          writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"can-preview.png"),files.png.data);
        }
      }
      if(ckg){
        expect(bound?.evidence.facts).toMatchObject({airport:"CKG",terminal:"T3",flight:"SQ818",localTime:"13:15",
          cnAddress:"重庆市渝北区双龙大道60号1幢",pickupId:"ckg-t3a-gtc-l1-taxi"});
        expect(files.png.data.readUInt32BE(16)).toBe(1100);
        expect(files.pdf.data.subarray(0,5).toString()).toBe("%PDF-");
        if(process.env.GOEAST_ARTIFACT_QA_DIR){
          writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"ckg-preview.pdf"),files.pdf.data);
          writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"ckg-preview.png"),files.png.data);
        }
      }
      if(tfu){
        expect(bound?.evidence.facts).toMatchObject({airport:"TFU",terminal:"T1",flight:"SQ846",localTime:"06:55",
          cnAddress:"四川省成都市简阳市站西大道万汇中心",pickupId:"tfu-t1-l1-taxi-ctuta"});
        expect(files.png.data.readUInt32BE(16)).toBe(1100);
        expect(files.pdf.data.subarray(0,5).toString()).toBe("%PDF-");
        if(process.env.GOEAST_ARTIFACT_QA_DIR){
          writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"tfu-preview.pdf"),files.pdf.data);
          writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"tfu-preview.png"),files.png.data);
        }
      }
      expect(await delivery.complete(claim!,clock,files)).toBe(true);
      expect(await delivery.claimCompletionNotice(clock,id)).not.toBeNull();
      await db.exec("RESET ROLE");
    }
    await db.exec("BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime");
    await db.query("select set_config('arrival_auto_preview.owner',$1,true)",[buyer]);
    if(files){
      expect(await delivery.download(id,buyer,"pdf")).toEqual(files.pdf.data);
      expect(await delivery.download(id,buyer,"png")).toEqual(files.png.data);
      expect(await delivery.download(id,"10000000-0000-4000-8000-000000000003","pdf")).toBeNull();
    }
    await db.query(sql.block,[tx.id,"evt_TestRefund","refund.created"]);
    await db.query(sql.revoke,[tx.id]);
    expect(await delivery.download(id,buyer,"pdf")).toBeNull();
    expect(await delivery.download(id,buyer,"png")).toBeNull();
    await db.exec("COMMIT");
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


it("produces the exact Beijing Chinese address card and rejects changed terminal and late charges",async()=>{
  const {row,checkout,tx}=await rehearsal(true);
  const paid=checkPreviewEvidenceSettlement(row,checkout,tx,cfg,env);
  expect(readPreviewEvidencePacket(id,paid,env)?.facts).toMatchObject({
    airport:"PEK",terminal:"T3",date:"2026-12-04",pickupId:"pek-t3-b1-taxi",cnAddress:"北京市首都机场三号航站楼三经路1号"});
  const badTrip={...row,trip:{...row.trip,date:"2026-12-03"}};
  expect(checkPreviewEvidenceSettlement(badTrip,checkout,tx,cfg,env)).toBeNull();
  expect(checkPreviewEvidenceSettlement({...row,verified:{...row.verified,terminal:"T2"}},checkout,tx,cfg,env)).toBeNull();
  const late=checkPreviewEvidenceSettlement(row,checkout,{...tx,created_at:"2026-12-02T14:04:00Z"},cfg,env);
  expect(late).not.toBeNull();
  expect(readPreviewEvidencePacket(id,late,env)).toBeNull();
  const {renderVercelArrivalBoundPreview}=await import("../arrival-vercel-renderer.mjs");
  const files=await renderVercelArrivalBoundPreview(id,{env,bound:paid});
  expect(files.png.data.readUInt32BE(16)).toBe(1100);
  expect(files.png.data.length).toBeGreaterThan(5000);
  if(process.env.GOEAST_ARTIFACT_QA_DIR){
    writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"arrival-pek-test.pdf"),files.pdf.data);
    writeFileSync(join(process.env.GOEAST_ARTIFACT_QA_DIR,"arrival-pek-test.png"),files.png.data);
  }
});

it("displays awaiting payment for the exact Beijing seal, never for an altered order",async()=>{
  const {previewConfirmationStatus}=await import("../arrival-auto-preview-http.mjs");
  const {row}=await rehearsal(true);
  const db=(data:unknown)=>({query:async()=>({rows:[data]})});
  expect(await previewConfirmationStatus(db(row),id,buyer)).toEqual({state:"awaiting_payment_confirmation"});
  expect(await previewConfirmationStatus(db({...row,trip:{...row.trip,airport:"PKX"}}),id,buyer)).toBeNull();
});

it("accepts the recorded sandbox checkout only when its linked converted payment matches exactly",async()=>{
  const {row,checkout,tx}=await rehearsal(true);
  const foreignCheckout={...checkout,order:{...checkout.order,sub_total:1290,tax_amount:0,discount_amount:0,
    amount_paid:10311,fx_amount:10311,fx_currency:"HKD",fx_rate:7.993023255814}};
  const foreignTx={...tx,currency:"HKD",amount:10311,amount_paid:10311,tax_amount:0};
  expect(checkPreviewEvidenceSettlement(row,foreignCheckout,foreignTx,cfg,env)?.payment.transactionId).toBe(tx.id);
  for(const bad of [{...foreignTx,amount:10310},{...foreignTx,amount_paid:10310},{...foreignTx,order:"ord_wrong"},
    {...foreignTx,currency:"EUR"},{...foreignTx,refunded_amount:1},{...foreignTx,tax_amount:1}]){
    expect(checkPreviewEvidenceSettlement(row,foreignCheckout,bad,cfg,env)).toBeNull();
  }
  expect(checkPreviewEvidenceSettlement(row,{...foreignCheckout,order:{...foreignCheckout.order,amount:1289}},foreignTx,cfg,env)).toBeNull();
});
