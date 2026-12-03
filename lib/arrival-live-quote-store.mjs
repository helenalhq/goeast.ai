import {randomUUID} from "node:crypto";

// This is deliberately not a checkout endpoint and does not accept a caller-supplied product.
export function liveAutomaticQuoteStore(transaction){
  return q=>transaction(async client=>{
    const r=await client.query("select arrival_orders.issue_live_automatic_quote($1,$2,$3,$4::jsonb,$5::jsonb,$6,$7) as id",
      [randomUUID(),q.owner,q.attempt,q.trip,q.verified,q.quoteExpires,q.dueAt]);
    const id=r.rows[0]?.id;
    return id?{id,state:"quoted"}:null;
  });
}
