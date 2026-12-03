// Server-only adapter for the existing Arrival database connection.
// Never pass a browser-supplied actor or renderer through this interface.
export function liveAutomaticDeliveryStore(transaction,actor){
  return {
    sweepExpired:()=>transaction(async client=>{
      const result=await client.query("select arrival_orders.sweep_expired_live_automatic_delivery() as count");
      return result.rows[0]?.count??0;
    }),
    claim:()=>transaction(async client=>{
      const r=await client.query("select job from arrival_orders.claim_live_automatic_delivery()");
      return r.rows[0]?.job??null;
    }),
    finish:(job,packet,pdf,png)=>transaction(async client=>{
      const r=await client.query("select arrival_orders.finish_live_automatic_delivery($1,$2,$3::jsonb,$4,$5,$6) as done",
        [job.id,job.lease,packet,pdf,png,actor]);
      return r.rows[0]?.done===true;
    })
  };
}
