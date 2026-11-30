import {isCreemMode,providerId} from "./arrival-order-binding.mjs";
const ref=value=>typeof value==="string"?value:value?.id;

/** Accept the provider's exact full refund; partial or ambiguous data must not revoke via polling. */
export function verifiedPreviewRefund(row,tx){
  return !!row&&!!tx&&isCreemMode(tx.mode,"test")&&tx.type==="payment"&&tx.status==="refunded"&&
    providerId(row.transaction_id,"tran_")&&tx.id===row.transaction_id&&
    providerId(row.provider_order,"ord_")&&ref(tx.order)===row.provider_order&&
    (tx.product==null||ref(tx.product)===row.product)&&tx.currency===row.currency&&
    Number.isSafeInteger(row.gross)&&row.gross>=row.subtotal&&tx.amount===row.subtotal&&
    tx.amount_paid===row.gross&&tx.refunded_amount===row.gross;
}
