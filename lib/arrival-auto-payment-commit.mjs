import {armArrivalTestSettlement} from "./arrival-auto-payment-bridge.mjs";
import {classifyBoundPreviewPayment} from "./arrival-auto-payment-reconciliation.mjs";
import {verifyPaid} from "./arrival-order-binding.mjs";
import {sql} from "./arrival-order-sql.mjs";

/** Called only after acquiring the transaction and order locks. */
export async function applyArrivalPayment(c,cfg,row,txn,checkout,tx,previewEligible,recovery,blocked,env=process.env){
  if(row.state!=="quoted")return false;
  const result=recovery?classifyBoundPreviewPayment(row,checkout,tx,cfg):null;
  const paid=result?(result.kind==="settled"?result:null):verifyPaid(row,checkout,tx,cfg);
  if(!paid){
    if(result && result.kind!=="hold")return false;
    if(!result&&(checkout.status!=="completed"||tx.id!==txn||tx.status==="pending"))throw new Error("Arrival payment is not settled");
    await c.query(sql.hold,[row.id]);
    return false;
  }
  if(!blocked&&previewEligible&&row.owner_id===cfg.testBuyer&&row.trip?.airport==="PVG"&&
    row.trip.flight==="ZZ0001"&&row.trip.hotel==="GOEAST INTERNAL QA - NOT A CUSTOMER"){
    if(!await armArrivalTestSettlement(c,cfg,env)&&recovery)return false;
  }
  const {rows}=await c.query(sql.markPaid,[row.id,paid.order,paid.transaction,paid.paidAt,paid.gross,blocked?"revoked":"paid"]);
  if(!rows[0]||blocked)return false;
  await c.query(sql.enqueueNotice,[row.id,"paid"]);
  return true;
}
