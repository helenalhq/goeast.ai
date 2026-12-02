import {expect,it} from "vitest";
import {checkoutMetadata} from "../arrival-order-binding.mjs";
import {classifyBoundPreviewPayment} from "../arrival-auto-payment-reconciliation.mjs";

const product="prod_6mUIh9LkfcmjyuSLmfByO";
const cfg={mode:"test",origin:"https://preview.goeast.ai",product,testBuyer:"ab9dc285-39cc-4823-bbe1-e0d01ee22bff"};
const row={id:"21a8e537-e2cc-4d31-aca9-bcb96af0fed2",state:"quoted",version:1,product,subtotal:1290,currency:"USD",
  verified:{terminal:"T1",localTime:"17:05"},checkout_id:"ch_fixture",owner_id:cfg.testBuyer,trip:{airport:"PVG",flight:"ZZ0001",hotel:"GOEAST INTERNAL QA - NOT A CUSTOMER"},
  checkout_started_at:new Date("2026-12-01T06:00:00Z"),quote_expires:new Date("2026-12-01T06:30:00Z"),due_at:new Date("2026-12-01T08:00:00Z")};
const checkout={id:row.checkout_id,mode:"test",product,request_id:row.id,metadata:checkoutMetadata(row,cfg),status:"completed",
  order:{id:"ord_test",type:"onetime",status:"paid",product,amount:1290,currency:"USD",transaction:"tran_test"}};
const tx={id:"tran_test",mode:"test",type:"payment",status:"paid",order:"ord_test",amount:1290,amount_paid:1290,currency:"USD",
  created_at:"2026-12-01T06:05:00Z"};

it("recovers a settled exact Test order without an event, keeping provider time",()=>{
  expect(classifyBoundPreviewPayment(row,checkout,tx,cfg)).toEqual({kind:"settled",order:"ord_test",transaction:"tran_test",
    paidAt:"2026-12-01T06:05:00.000Z",gross:1290});
});
it("keeps pending or incomplete provider records pending and does not synthesize payment",()=>{
  expect(classifyBoundPreviewPayment(row,{...checkout,status:"pending"},undefined,cfg)).toEqual({kind:"pending"});
  expect(classifyBoundPreviewPayment(row,checkout,undefined,cfg)).toEqual({kind:"pending"});
  expect(classifyBoundPreviewPayment(row,checkout,{...tx,status:"pending"},cfg)).toEqual({kind:"pending"});
});
it("never admits another checkout, trip, buyer, product or live configuration",()=>{
  for(const [r,c,e] of [
    [row,{...checkout,id:"ch_other"},cfg],[row,{...checkout,request_id:"other"},cfg],
    [row,{...checkout,mode:"prod"},cfg],[row,{...checkout,product:"prod_other"},cfg],
    [{...row,owner_id:"other"},checkout,cfg],[{...row,trip:{...row.trip,flight:"NH967"}},checkout,cfg],
    [row,checkout,{...cfg,mode:"live"}],[{...row,state:"paid"},checkout,cfg],
  ] as const) expect(classifyBoundPreviewPayment(r,c,tx,e)).toEqual({kind:"ignore"});
});
it("puts a correlated paid transaction on hold for a refund or amount mismatch rather than generating",()=>{
  for(const bad of [{...tx,status:"refunded",refunded_amount:1290},{...tx,status:"partially_refunded",refunded_amount:1},{...tx,status:"chargeback"},{...tx,amount_paid:1000}])
    expect(classifyBoundPreviewPayment(row,checkout,bad,cfg)).toEqual({kind:"hold"});
});

it("distinguishes provider charge time from callback arrival and preserves the cutoff boundary",()=>{
  const end=new Date(row.quote_expires).getTime();
  for(const [offset,kind] of [[-1000,"settled"],[0,"settled"],[1000,"late"]] as const){
    expect(classifyBoundPreviewPayment(row,checkout,{...tx,created_at:new Date(end+offset).toISOString()},cfg))
      .toMatchObject({kind,transaction:tx.id});
  }
  expect(classifyBoundPreviewPayment(row,checkout,{...tx,created_at:new Date(row.due_at).toISOString()},cfg))
    .toMatchObject({kind:"late",transaction:tx.id});
});

it("uses two bounded read-only lookups and never tries to settle a pending checkout",async()=>{
  const {fetchBoundPreviewPayment}=await import("../arrival-auto-payment-reconciliation.mjs");
  const {vi}=await import("vitest");
  const get=vi.fn(async()=>({...checkout,status:"pending"}));
  expect(await fetchBoundPreviewPayment(row,cfg,get)).toEqual({kind:"pending"});
  expect(get).toHaveBeenCalledExactlyOnceWith("checkouts?checkout_id=ch_fixture");
  get.mockReset().mockRejectedValueOnce(new Error("timeout"));
  await expect(fetchBoundPreviewPayment(row,cfg,get)).rejects.toThrow("timeout");
  expect(get).toHaveBeenCalledTimes(1);
  get.mockReset().mockResolvedValueOnce(checkout).mockResolvedValueOnce(tx as never);
  const snapshot=await fetchBoundPreviewPayment(row,cfg,get);
  expect(snapshot).toMatchObject({kind:"candidate",txn:tx.id});
  expect(get.mock.calls).toEqual([["checkouts?checkout_id=ch_fixture"],["transactions?transaction_id=tran_test"]]);
});

it("recovers only the exact Daxing synthetic combination",()=>{
  const pkx={...row,trip:{...row.trip,airport:"PKX",flight:"ZZ0004"},verified:{...row.verified,terminal:"Main terminal"}};
  expect(classifyBoundPreviewPayment(pkx,{...checkout,metadata:checkoutMetadata(pkx,cfg)},tx,cfg).kind).toBe("settled");
  for(const bad of [
    {...pkx,trip:{...pkx.trip,flight:"SQ810"}},
    {...pkx,trip:{...pkx.trip,airport:"PEK"}},
    {...pkx,verified:{...pkx.verified,terminal:"T2"}},
    {...pkx,trip:{...pkx.trip,hotel:"Ordinary Hotel"}},
  ]) expect(classifyBoundPreviewPayment(bad,{...checkout,metadata:checkoutMetadata(bad,cfg)},tx,cfg).kind).toBe("ignore");
});
