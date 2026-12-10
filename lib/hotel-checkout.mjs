import {isId,isCreemMode,providerId} from "./arrival-order-binding.mjs";
export const HOTEL_TEST_SKU="prod_6MOYGOGV5LieGjAxTNG2PL";
export const HOTEL_PRICE=990;
export const HOTEL_OFFER="hotel_decision_card_v1";
export const HOTEL_ORIGIN="https://preview.goeast.ai";
export const HOTEL_LIVE_ORIGIN="https://www.goeast.ai";
export const HOTEL_LIVE_PROJECT="vdmpcrgpvjeuozbalbpt";
export const HOTEL_PATH="/china-travel-cards/hotel";
export const hotelSandbox={mode:"test",origin:HOTEL_ORIGIN,sku:HOTEL_TEST_SKU,api:"https://test-api.creem.io/v1/"};
const mailbox=/^[A-Za-z0-9._+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const notHotel=new Set([HOTEL_TEST_SKU,"prod_CQaW8e0RVmSiDN67vbxh6","prod_25bklBZMAx6pBs06YhZw5f","prod_6mUIh9LkfcmjyuSLmfByO"]);
export function hotelDormantHealthToken(origin,v=process.env){
 if(v.VERCEL_ENV!=="production"||origin!==HOTEL_LIVE_ORIGIN||
    v.NEXT_PUBLIC_SUPABASE_URL!=="https://"+HOTEL_LIVE_PROJECT+".supabase.co"||
    v.HOTEL_LIVE_ENABLED!=="no"||v.HOTEL_LIVE_INTAKE!=="no"||v.HOTEL_LIVE_OPS_READY!=="no")return null;
 const token=v.HOTEL_LIVE_OPERATOR_TOKEN;
 return typeof token==="string"&&/^[-_A-Za-z0-9]{32,256}$/.test(token)?token:null;
}
export function hotelLiveSettings(origin,v=process.env){
 if(v.VERCEL_ENV!=="production"||origin!==HOTEL_LIVE_ORIGIN||v.HOTEL_LIVE_ENABLED!=="yes"||
    v.NEXT_PUBLIC_SUPABASE_URL!=="https://"+HOTEL_LIVE_PROJECT+".supabase.co")return null;
 const sku=v.HOTEL_LIVE_CREEM_PRODUCT,creemKey=v.HOTEL_LIVE_CREEM_KEY,secret=v.HOTEL_LIVE_WEBHOOK_SECRET;
 const from=v.HOTEL_LIVE_NOTICE_FROM,to=v.HOTEL_LIVE_NOTICE_TO,resend=v.HOTEL_LIVE_RESEND_KEY,opsToken=v.HOTEL_LIVE_OPERATOR_TOKEN;
 if(typeof sku!=="string"||typeof creemKey!=="string"||typeof secret!=="string"||
    typeof resend!=="string"||typeof from!=="string"||typeof to!=="string"||typeof opsToken!=="string"||
    !providerId(sku,"prod_")||notHotel.has(sku)||!/^creem_(?!test_)[A-Za-z0-9_-]+$/.test(creemKey??"")||
    !/^[!-~]{24,256}$/.test(secret??"")||!/^re_[A-Za-z0-9_-]+$/.test(resend??"")||
    !mailbox.test(to??"")||!mailbox.test(from??"")||!/^[-_A-Za-z0-9]{32,256}$/.test(opsToken??""))return null;
 return {mode:"live",origin:HOTEL_LIVE_ORIGIN,sku,api:"https://api.creem.io/v1/",creemKey,secret,from,to,resend,opsToken};
}
export function hotelWorkNoticeBound(c){
 return c?.mode==="live"&&c.from?.toLowerCase()==="goeast@chinamed.cc"&&c.to?.toLowerCase()==="pcliu.fd@gmail.com";
}
export function hotelIntakeOpen(c,v=process.env){
 return c?.mode==="test"||(hotelWorkNoticeBound(c)&&v.HOTEL_LIVE_INTAKE==="yes"&&v.HOTEL_LIVE_OPS_READY==="yes");
}
export function hotelPublicEntryOpen(host,v=process.env){
 return host==="www.goeast.ai"&&hotelIntakeOpen(hotelLiveSettings(HOTEL_LIVE_ORIGIN,v),v);
}
export function cleanHotelReturn(params){
 const id=isId(params.id)?params.id:"";
 const unexpected=Object.keys(params).some(k=>k!=="id")||(params.id!==undefined&&!id);
 return {id,redirectTo:unexpected?HOTEL_PATH+(id?"?id="+id:""):null};
}
const ref=v=>typeof v==="string"?v:v?.id;
export const metadata=(id,cfg=hotelSandbox)=>({offer_id:HOTEL_OFFER,order_id:id,hotel_environment:cfg.mode});
export const successUrl=(id,cfg=hotelSandbox)=>cfg.origin+HOTEL_PATH+"?id="+id;
function correlated(id,c,cfg){
 return isId(id)&&providerId(c?.id,"ch_")&&isCreemMode(c.mode,cfg.mode)&&ref(c.product)===cfg.sku&&
   Object.entries(metadata(id,cfg)).every(([k,v])=>c.metadata?.[k]===v)&&(c.request_id==null||c.request_id===id);
}
export function pendingCheckout(id,c,cfg=hotelSandbox){
 if(!correlated(id,c,cfg)||c.status!=="pending"||c.success_url!==successUrl(id,cfg))return null;
 const paths=cfg.mode==="test"?["https://www.creem.io","https://creem.io"].map(h=>h+"/test/checkout/"+cfg.sku+"/"+c.id):["https://www.creem.io/checkout/"+cfg.sku+"/"+c.id];
 if(!["https://checkout.creem.io/"+c.id,...paths].includes(c.checkout_url))return null;
 return {id:c.id,url:c.checkout_url};
}
export function hotelLiveProductMatches(product,cfg){
 return cfg.mode==="live"&&product?.id===cfg.sku&&isCreemMode(product.mode,cfg.mode)&&
  product.price===HOTEL_PRICE&&product.currency==="USD"&&product.billing_type==="onetime"&&product.status==="active";
}
export function verifiedHotelPayment(row,event,c,t,cfg=hotelSandbox){
 const stamp=t?.created_at;
 const at=typeof stamp==="number"&&Number.isSafeInteger(stamp) ? +new Date(stamp) : typeof stamp==="string" ? Date.parse(stamp) : NaN;
 const o=c?.order, tax=t?.tax_amount??0;
 if(!correlated(row.id,c,cfg)||row.checkout_id!==c.id||c.status!=="completed"||
    (event&&(!correlated(row.id,event,cfg)||event.id!==c.id||event.order?.id!==o?.id||
      (event.order?.transaction!=null&&event.order.transaction!==o?.transaction)))||
    !providerId(o?.id,"ord_")||ref(o.product)!==cfg.sku||o.status!=="paid"||o.type!=="onetime"||o.currency!=="USD"||o.amount!==HOTEL_PRICE||
    !providerId(t?.id,"tran_")||t.id!==o.transaction||ref(t.order)!==o.id||!isCreemMode(t.mode,cfg.mode)||
    t.type!=="payment"||t.status!=="paid"||t.currency!=="USD"||t.amount!==HOTEL_PRICE||
    (t.product!=null&&ref(t.product)!==cfg.sku)||(t.discount_amount??0)!==0||(t.refunded_amount??0)!==0||
    !Number.isSafeInteger(tax)||tax<0||t.amount_paid!==HOTEL_PRICE+tax||!Number.isFinite(at)||!Number.isFinite(+row.created_at)||at<+row.created_at)return null;
 return {order:o.id,transaction:t.id,paidAt:new Date(at).toISOString()};
}
export function paidNotice(id,cfg=hotelSandbox){
 if(cfg.mode==="live")return {subject:"[GoEast Hotel Card] Paid "+id,text:"Verified GoEast hotel card payment for request "+id+". Check the protected queue before fulfillment.",key:"goeast-hotel-live-paid-"+id};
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
