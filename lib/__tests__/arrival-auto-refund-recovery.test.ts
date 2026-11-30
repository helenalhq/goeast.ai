import { expect,it } from "vitest";
import { verifiedPreviewRefund } from "../arrival-auto-refund-recovery.mjs";
const row={transaction_id:"tran_test42",provider_order:"ord_test42",currency:"USD",subtotal:1290,gross:1290,product:"prod_test42"};
const payment={id:row.transaction_id,order:row.provider_order,mode:"test",status:"refunded",type:"payment",currency:"USD",amount:1290,amount_paid:1290,refunded_amount:1290,product:row.product};
it("reconciles only a directly verified full Creem Test refund for the same charge",()=>{
  expect(verifiedPreviewRefund(row,payment)).toBe(true);
  expect(verifiedPreviewRefund(row,{...payment,order:{id:row.provider_order},product:{id:row.product}})).toBe(true);
  for(const change of [{id:"tran_other"},{order:"ord_other"},{mode:"prod"},{status:"paid"},{status:"partially_refunded"},{type:"invoice"},{currency:"EUR"},{amount_paid:1190},{refunded_amount:30},{product:"prod_other"}])
    expect(verifiedPreviewRefund(row,{...payment,...change})).toBe(false);
});
