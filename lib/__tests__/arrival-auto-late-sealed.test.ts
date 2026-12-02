import {expect,it,vi} from "vitest";
import {applyArrivalPayment} from "../arrival-auto-payment-commit.mjs";
import {bindPreviewEvidence,checkPreviewEvidenceSettlement,readPreviewEvidencePacket} from "../arrival-preview-evidence-packet.mjs";
import {checkoutMetadata} from "../arrival-order-binding.mjs";
import {sql} from "../arrival-order-sql.mjs";

const origin="https://preview.goeast.ai", product="prod_6mUIh9LkfcmjyuSLmfByO";
const cfg={mode:"test",origin,product,testBuyer:"f0000000-0000-4000-8000-000000000099"};
const env:NodeJS.ProcessEnv={NODE_ENV:"test",VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:origin,
  ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes"};
const now=new Date("2026-12-02T07:20:00Z"), checkedAt=now.toISOString();
const submitted={id:"f0000000-0000-4000-8000-000000000011",owner_id:cfg.testBuyer,product,version:1,state:"submitted",
  trip:{airport:"PVG",date:"2026-12-03",flight:"NH967",hotel:"Courtyard Shanghai International Tourism and Resorts Zone",preferences:[]}};
const proof={state:"evidence_verified",arrival:{terminal:"T2",localTime:"00:36",checkedAt},
  hotel:{branchId:"marriott-shatr",name:"上海国际旅游度假区万怡酒店",cnAddress:"上海市浦东新区秀浦路3999弄17号"},
  transport:{pickupId:"pvg-t2-door-26"},sources:{hotel:"https://www.marriott.com.cn/hotels/shatr-courtyard-shanghai-international-tourism-and-resorts-zone/overview/",transport:"https://www.shairport.com/pudong/czc/index.html"}};
const fixture=(offset:number)=>{
  const quote=bindPreviewEvidence(submitted,proof,cfg,env,now)!;
  const row={...submitted,state:"quoted",currency:"USD",subtotal:1290,checkout_id:"ch_sealed",checkout_started_at:checkedAt,
    quote_expires:quote.quoteExpires,due_at:quote.dueAt,verified:quote.verified};
  const checkout={id:row.checkout_id,mode:"test",product,request_id:row.id,status:"completed",metadata:checkoutMetadata(row,cfg),
    order:{id:"ord_sealed",transaction:"tran_sealed",product,type:"onetime",status:"paid",currency:"USD",amount:1290}};
  const tx={id:"tran_sealed",order:"ord_sealed",mode:"test",type:"payment",status:"paid",currency:"USD",amount:1290,
    amount_paid:1290,created_at:new Date(Date.parse(row.quote_expires)+offset).toISOString()};
  return {row,checkout,tx};
};
it.each([true,false])("records a late sealed charge without creating a packet from polling=%s",async(poll)=>{
  const {row,checkout,tx}=fixture(1000);
  const c={query:vi.fn(async(_q:string,_args?:unknown[])=>({rows:[{id:row.id}]}))};
  expect(await applyArrivalPayment(c,cfg,row,tx.id,checkout,tx,true,poll,false,env)).toBe(false);
  expect(c.query.mock.calls).toEqual([[sql.markPaid,[row.id,"ord_sealed",tx.id,tx.created_at,1290,"held"]]]);
  const bound=checkPreviewEvidenceSettlement(row,checkout,tx,cfg,env);
  expect(bound?.payment.transactionId).toBe(tx.id);
  expect(readPreviewEvidencePacket(row.id,bound,env)).toBeNull();
});
it("only the intact, on-time seal can enqueue a report; a wrong seal remains untouched",async()=>{
  const {row,checkout,tx}=fixture(0);
  const c={query:vi.fn(async(_q:string,_args?:unknown[])=>({rows:[{enqueued:true}]}))};
  expect(await applyArrivalPayment(c,cfg,row,tx.id,{...checkout,metadata:{...checkout.metadata,arrival_evidence_sha256:"0".repeat(64)}},tx,true,false,false,env)).toBe(false);
  expect(c.query).not.toHaveBeenCalled();
  expect(await applyArrivalPayment(c,cfg,row,tx.id,checkout,tx,true,true,false,env)).toBe(true);
  expect(c.query).toHaveBeenCalledWith(sql.markPaid,[row.id,"ord_sealed",tx.id,tx.created_at,1290,"paid"]);
  expect(c.query).toHaveBeenLastCalledWith("select arrival_auto_preview.enqueue_evidence_settlement($1,$2) as enqueued",[row.id,row.verified.arrivalEvidence.digest]);
  expect(readPreviewEvidencePacket(row.id,checkPreviewEvidenceSettlement(row,checkout,tx,cfg,env),env)?.facts.flight).toBe("NH967");
});
