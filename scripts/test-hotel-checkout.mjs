import test from 'node:test';
import assert from 'node:assert/strict';
import { HOTEL_TEST_SKU as sku, metadata, pendingCheckout, verifiedHotelPayment, paidNotice } from '../lib/hotel-checkout.mjs';
const id='b538d751-dd7d-484f-a4ac-a4e8e4ea4a7b';
const checkoutId='ch_a12';
const base={id:checkoutId,mode:'test',product:sku,status:'pending',success_url:'https://preview.goeast.ai/china-travel-cards/hotel?id='+id,request_id:id,metadata:metadata(id),checkout_url:'https://www.creem.io/test/checkout/'+sku+'/'+checkoutId};
test('checkout requires the test SKU, bound metadata and narrowly allowed checkout destination',()=>{
 assert.equal(pendingCheckout(id,base)?.id,checkoutId);
 for(const patch of [{mode:'prod'},{product:'prod_other'},{checkout_url:'https://evil.example/'+checkoutId},{success_url:'https://evil.example'},{metadata:{}},{request_id:'other'}])assert.equal(pendingCheckout(id,{...base,...patch}),null);
});
const completed={...base,status:'completed',order:{id:'ord_a12',product:sku,transaction:'tran_a12',currency:'USD',type:'onetime',status:'paid',amount:990}};
const transaction={id:'tran_a12',type:'payment',mode:'test',status:'paid',order:'ord_a12',currency:'USD',amount:990,amount_paid:990,created_at:'2026-12-08T09:15:00Z'};
const webhook={...completed,order:{id:'ord_a12',transaction:'tran_a12'}};
const row={id,checkout_id:checkoutId,created_at:new Date('2026-12-08T09:00:00Z')};
test('payment requires two authentic matching provider records and the same checkout',()=>{
 assert.equal(verifiedHotelPayment(row,webhook,completed,transaction)?.transaction,'tran_a12');
 assert.equal(verifiedHotelPayment(row,webhook,completed,{...transaction,created_at:Date.parse(transaction.created_at)})?.paidAt,"2026-12-08T09:15:00.000Z");
 assert.equal(verifiedHotelPayment(row,webhook,completed,{...transaction,created_at:Math.floor(Date.parse(transaction.created_at)/1000)}),null);
 for(const patch of [{currency:'EUR'},{amount:900},{status:'pending'},{refunded_amount:100},{order:'ord_b12'},{mode:'prod'}])assert.equal(verifiedHotelPayment(row,webhook,completed,{...transaction,...patch}),null);
 assert.equal(verifiedHotelPayment({...row,checkout_id:'ch_other'},webhook,completed,transaction),null);
 assert.equal(verifiedHotelPayment(row,{...webhook,order:{...webhook.order,transaction:'tran_other'}},completed,transaction),null);
});
test('internal notification carries no hotel details or customer identity',()=>{
 const n=paidNotice(id);assert.deepEqual(Object.keys(n).sort(),['key','subject','text']);
 assert.equal(n.subject,'[GoEast Hotel Card Test] Paid '+id);assert.ok(n.text.includes(id));
 assert.equal(n.key,'goeast-hotel-preview-paid-'+id);
});
