import {isSyntheticArrivalTestTrip,isDaxingTestTrip} from "./arrival-auto-test-fixture.mjs";
import {armArrivalTestSettlement} from "./arrival-auto-payment-bridge.mjs";
import {classifyBoundPreviewPayment} from "./arrival-auto-payment-reconciliation.mjs";
import {classifyVerifiedCharge} from "./arrival-order-binding.mjs";
import {checkPreviewEvidenceSettlement} from "./arrival-preview-evidence-packet.mjs";
import {sql} from "./arrival-order-sql.mjs";

/** Called only after acquiring the transaction and order locks. */
export async function applyArrivalPayment(c,cfg,row,txn,checkout,tx,previewEligible,recovery,blocked,env=process.env){
  if(row.state!=="quoted")return false;
  const evidenceLane=cfg.mode==="test"&&cfg.origin==="https://preview.goeast.ai"&&!!row.verified?.arrivalEvidence;
  const bound=evidenceLane&&previewEligible?checkPreviewEvidenceSettlement(row,checkout,tx,cfg,env):null;
  if(evidenceLane&&!bound)return false;
  const daxingTest=cfg.mode==="test"&&cfg.origin==="https://preview.goeast.ai"&&isDaxingTestTrip(row.trip);
  if(daxingTest&&!blocked&&(!previewEligible||row.owner_id!==cfg.testBuyer||!isSyntheticArrivalTestTrip(row.trip,row.verified?.terminal)))return false;
  const result=recovery?classifyBoundPreviewPayment(row,checkout,tx,cfg):null;
  const charge=result
    ?(result.kind==="settled"||result.kind==="late"?{disposition:result.kind==="late"?"late":"on_time",payment:result}:null)
    :classifyVerifiedCharge(row,checkout,tx,cfg);
  const paid=charge?.payment;
  if(!paid){
    if(result && result.kind!=="hold")return false;
    if(!result&&(checkout.status!=="completed"||tx.id!==txn||tx.status==="pending"))throw new Error("Arrival payment is not settled");
    await c.query(sql.hold,[row.id]);
    return false;
  }
  if(paid.transaction!==txn)throw new Error("Arrival payment transaction changed");
  if(charge.disposition==="late"){
    // Preserve a verifiable payment for review/refund without arming any delivery trigger.
    await c.query(sql.markPaid,[row.id,paid.order,paid.transaction,paid.paidAt,paid.gross,blocked?"revoked":"held"]);
    return false;
  }
  if(bound&&!blocked&&!await armArrivalTestSettlement(c,cfg,env))return false;
  if(!blocked&&previewEligible&&row.owner_id===cfg.testBuyer&&isSyntheticArrivalTestTrip(row.trip,row.verified?.terminal)){
    if(!await armArrivalTestSettlement(c,cfg,env)&&(recovery||daxingTest))return false;
  }
  const {rows}=await c.query(sql.markPaid,[row.id,paid.order,paid.transaction,paid.paidAt,paid.gross,blocked?"revoked":"paid"]);
  if(!rows[0]||blocked)return false;
  if(daxingTest){
    // A half-migrated environment must not commit an accepted Test settlement without its job.
    const result=await c.query("select arrival_auto_preview.daxing_test_job_exists($1,$2) as exists",[row.id,txn]);
    if(result.rows[0]?.exists!==true)throw Error("Daxing Test settlement did not enqueue its report");
  }
  if(bound){
    const enqueued=await c.query("select arrival_auto_preview.enqueue_evidence_settlement($1,$2) as enqueued",
      [row.id,bound.evidence.digest]);
    if(enqueued.rows[0]?.enqueued!==true)throw Error("Bound test payment did not enqueue its report");
  }else await c.query(sql.enqueueNotice,[row.id,"paid"]);
  return true;
}
