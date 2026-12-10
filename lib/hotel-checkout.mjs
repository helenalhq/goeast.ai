import {isId,providerId} from "./arrival-order-binding.mjs";
export const HOTEL_TEST_SKU="prod_6MOYGOGV5LieGjAxTNG2PL";
export const HOTEL_PRICE=990;
export const HOTEL_OFFER="hotel_decision_card_v1";
export const HOTEL_ORIGIN="https://preview.goeast.ai";
const ref=v=>typeof v==="string"?v:v?.id;
export const metadata=id=>({offer_id:HOTEL_OFFER,order_id:id,hotel_environment:"test"});
export const successUrl=id=>HOTEL_ORIGIN+"/china-travel-cards/hotel?id="+id;
function correlated(id,c){
 return isId(id)&&providerId(c?.id,"ch_")&&c.mode==="test"&&ref(c.product)===HOTEL_TEST_SKU&&
   Object.entries(metadata(id)).every(([k,v])=>c.metadata?.[k]===v)&&(c.request_id==null||c.request_id===id);
}
export function pendingCheckout(id,c){
 if(!correlated(id,c)||c.status!=="pending"||c.success_url!==successUrl(id))return null;
 if(![ "https://checkout.creem.io/"+c.id, ...["https://www.creem.io","https://creem.io"].map(h=>h+"/test/checkout/"+HOTEL_TEST_SKU+"/"+c.id)].includes(c.checkout_url))return null;
 return {id:c.id,url:c.checkout_url};
}
export function verifiedHotelPayment(row,event,c,t){
 const stamp=t?.created_at;
 const at=typeof stamp==="number"&&Number.isSafeInteger(stamp) ? +new Date(stamp) : typeof stamp==="string" ? Date.parse(stamp) : NaN;
 const o=c?.order, tax=t?.tax_amount??0;
 if(!correlated(row.id,c)||row.checkout_id!==c.id||c.status!=="completed"||
    (event&&(!correlated(row.id,event)||event.id!==c.id||event.order?.id!==o?.id||
      (event.order?.transaction!=null&&event.order.transaction!==o?.transaction)))||
    !providerId(o?.id,"ord_")||ref(o.product)!==HOTEL_TEST_SKU||o.status!=="paid"||o.type!=="onetime"||o.currency!=="USD"||o.amount!==HOTEL_PRICE||
    !providerId(t?.id,"tran_")||t.id!==o.transaction||ref(t.order)!==o.id||t.mode!=="test"||
    t.type!=="payment"||t.status!=="paid"||t.currency!=="USD"||t.amount!==HOTEL_PRICE||
    (t.product!=null&&ref(t.product)!==HOTEL_TEST_SKU)||(t.discount_amount??0)!==0||(t.refunded_amount??0)!==0||
    !Number.isSafeInteger(tax)||tax<0||t.amount_paid!==HOTEL_PRICE+tax||!Number.isFinite(at)||!Number.isFinite(+row.created_at)||at<+row.created_at)return null;
 return {order:o.id,transaction:t.id,paidAt:new Date(at).toISOString()};
}
export function paidNotice(id){
 return {subject:"[GoEast Hotel Card Test] Paid "+id,text:"GoEast Preview only. Verified test payment for hotel request "+id+". Check the protected queue before handling this request. Not a customer order.",key:"goeast-hotel-preview-paid-"+id};
}

// The two times are fixed when the comparison is saved, auditable in UTC.
export function hotelCheckoutWindow(checkIn,now=new Date()){
 if(typeof checkIn!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(checkIn)||!Number.isFinite(+now))return null;
 const utcDay=Date.parse(checkIn+"T00:00:00Z");
 if(!Number.isFinite(utcDay)||new Date(utcDay).toISOString().slice(0,10)!==checkIn)return null;
 const usefulUntil=utcDay-8*3600_000; // Start of check-in day in China.
 const readyBy=+now+12*3600_000, payBy=+now+30*60_000;
 return readyBy<usefulUntil?{payBy:new Date(payBy).toISOString(),readyBy:new Date(readyBy).toISOString()}:null;
}
function hotelStamp(value){return value instanceof Date?+value:typeof value==="string"?Date.parse(value):NaN;}
export function hotelWindowOpen(window,now=new Date()){
 const pay=hotelStamp(window?.payBy),ready=hotelStamp(window?.readyBy);
 return Number.isFinite(pay)&&Number.isFinite(ready)&&pay<ready&&+now<pay;
}
export function hotelWasLate(payBy,verifiedPaidAt){
 const cutoff=hotelStamp(payBy),actual=hotelStamp(verifiedPaidAt);
 return !Number.isFinite(cutoff)||!Number.isFinite(actual)||actual>=cutoff;
}
