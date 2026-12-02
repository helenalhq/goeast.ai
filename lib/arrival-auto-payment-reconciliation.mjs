import {isSyntheticArrivalTestTrip} from "./arrival-auto-test-fixture.mjs";
import {checkoutMetadata,isCreemMode,isId,providerId,classifyVerifiedCharge} from "./arrival-order-binding.mjs";

const sku="prod_6mUIh9LkfcmjyuSLmfByO";
const ref=value=>typeof value==="string"?value:value?.id;

/** Pure Preview classification. No HTTP, database mutation, or eligibility for live payments. */
export function classifyBoundPreviewPayment(row,checkout,tx,cfg){
  if(!eligible(row,cfg))return {kind:"ignore"};
  if(!checkout)return {kind:"pending"};
  if(!matches(row,checkout,cfg))return {kind:"ignore"};
  const order=checkout.order;
  if(checkout.status!=="completed"||order?.status!=="paid"||!providerId(order.id,"ord_")||
    !providerId(order.transaction,"tran_")||tx?.id!==order.transaction||ref(tx.order)!==order.id||
    !isCreemMode(tx.mode,"test")||tx.type!=="payment"||!["paid","refunded","partially_refunded","chargeback"].includes(tx.status))return {kind:"pending"};
  const charge=classifyVerifiedCharge(row,checkout,tx,cfg);
  if(!charge)return {kind:"hold"};
  return charge.disposition==="late"?{kind:"late",...charge.payment}:{kind:"settled",...charge.payment};
}

function eligible(row,cfg){
  return !(cfg?.mode!=="test"||cfg.origin!=="https://preview.goeast.ai"||cfg.product!==sku||
    !isId(cfg.testBuyer)||!isId(row?.id)||row.state!=="quoted"||row.owner_id!==cfg.testBuyer||
    row.product!==sku||
    !/^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$/.test(row.verified?.localTime??"")||
    !(isSyntheticArrivalTestTrip(row.trip,row.verified?.terminal)||
      (row.trip?.airport==="PVG"&&["T1","T2"].includes(row.verified?.terminal)&&/^[0-9a-f]{64}$/.test(row.verified?.arrivalEvidence?.digest??"")))||!providerId(row.checkout_id,"ch_"));
}
function matches(row,checkout,cfg){
  return !(checkout.id!==row.checkout_id||checkout.request_id!==row.id||
    !isCreemMode(checkout.mode,"test")||ref(checkout.product)!==sku||
    !Object.entries(checkoutMetadata(row,cfg)).every(([key,value])=>checkout.metadata?.[key]===value));
}

/** Only the already-bound Checkout and its transaction are read, with no retry in this invocation. */
export async function fetchBoundPreviewPayment(row,cfg,get){
  if(!eligible(row,cfg))return {kind:"ignore"};
  const checkout=await get("checkouts?checkout_id="+encodeURIComponent(row.checkout_id));
  if(!checkout)return {kind:"pending"};
  if(!matches(row,checkout,cfg))return {kind:"ignore"};
  const txn=checkout.order?.transaction;
  if(checkout.status!=="completed"||checkout.order?.status!=="paid"||!providerId(txn,"tran_"))return {kind:"pending"};
  const tx=await get("transactions?transaction_id="+encodeURIComponent(txn));
  return {kind:"candidate",txn,checkout,tx};
}
