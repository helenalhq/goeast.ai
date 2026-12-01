import { PGlite } from "@electric-sql/pglite";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { runSettledArrivalPreview } from "../arrival-auto-online-worker.mjs";
import { automaticPreviewRead, automaticPreviewStatus } from "../arrival-auto-preview-http.mjs";
import { ArrivalDelivery } from "../arrival-auto-delivery.mjs";
import { armArrivalTestSettlement } from "../arrival-auto-payment-bridge.mjs";

const id="f0000000-0000-4000-8000-000000000001";
const owner="f0000000-0000-4000-8000-000000000002";
const sku="prod_6mUIh9LkfcmjyuSLmfByO";
const env={...process.env,VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:"https://preview.goeast.ai",ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes"};
const sql=(dir:string,file:string)=>readFileSync("supabase/"+dir+"/"+file,"utf8");
it.each(["authorized", "wrong-owner", "production", "wrong-project", "ordinary-trip", "revoked-at-payment", "rolled-back"])("only enqueues settled QA orders: %s",async kind=>{
  const db=new PGlite();
  try{
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE goeast_arrival_orders_runtime");
    await db.exec(sql("arrival-orders","install.sql"));
    await db.exec(sql("arrival-autodelivery-preview","install.sql"));
    await db.exec(sql("arrival-autodelivery-preview","reader.sql"));
    await db.exec(sql("arrival-autodelivery-preview","payment-bridge.sql"));
    await db.exec(sql("arrival-autodelivery-preview","worker.sql"));
    const trip={airport:"PVG",date:"2026-12-04",preferences:["no_mobile_data"],flight:"ZZ0001",hotel:kind==="ordinary-trip"?"Real hotel":"GOEAST INTERNAL QA - NOT A CUSTOMER"};
    await db.query("INSERT INTO arrival_orders.orders(id,owner_id,trip,product,subtotal,currency,terms_version,state,checkout_id,checkout_url,quote_expires,due_at,verified) VALUES ($1,$2,$3,$4,1290,'USD','test','quoted','ch_test','https://example.test',now()+interval '1 hour',now()+interval '2 hour',$5)",[id,owner,trip,sku,{terminal:"T1",localTime:"17:05"}]);
    await db.exec("BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime;");
    await armArrivalTestSettlement(db,{mode:"test",origin:env.ARRIVAL_ORDERS_ORIGIN,testBuyer:kind==="wrong-owner"?id:owner,product:sku},kind==="production"?{...env,VERCEL_ENV:"production"}:kind==="wrong-project"?{...env,ARRIVAL_ORDERS_DB_PROJECT:"vdmpcrgpvjeuozbalbpt"}:env);
    await db.query("UPDATE arrival_orders.orders SET state=$2,paid_at=now(),provider_order='ord_test',transaction_id='tran_test',gross=1290 WHERE id=$1",[id,kind==="revoked-at-payment"?"revoked":"paid"]);
    await db.exec(kind==="rolled-back"?"ROLLBACK":"COMMIT");
    const jobs=async()=> (await db.query("select order_id,owner_id,event_id from arrival_auto_preview.jobs")).rows;
    expect(await jobs()).toEqual(kind==="authorized"?[{order_id:id,owner_id:owner,event_id:"tran_test"}]:[]);
    if(kind==="authorized"){
      await db.exec("BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime;");
      await db.query("UPDATE arrival_orders.orders SET state='paid' WHERE id=$1",[id]);
      await db.exec("COMMIT");
      expect(await jobs()).toHaveLength(1);
      const fetchImpl=vi.fn().mockImplementation(async()=>Response.json({id:"00000000-0000-4000-8000-000000000012"}));
      const settings={mode:"test",key:"re_test",to:"qa@example.test"};
      await db.exec("SET ROLE goeast_arrival_preview_worker");
      const fakeFile=(data:Buffer)=>({data,sha256:createHash("sha256").update(data).digest("hex")});
      const renderRecipe=process.env.GOEAST_RUN_REAL_QA_RENDER==="1"?undefined:vi.fn(async(orderId:string,{lookup}:{lookup?:(id:string)=>any}={})=>{
        expect(lookup?.(orderId)?.trip).toMatchObject({flight:"ZZ0001",terminal:"T1"});
        return {pdf:fakeFile(Buffer.from("%PDF-qa")),png:fakeFile(Buffer.from([137,80,78,71,13,10,26,10,1]))};
      });
      const time=Date.now()+3000;
      const clock=()=>new Date(time);
      const crashed=vi.fn(async()=>{throw new Error("Transient renderer outage")});
      await expect(runSettledArrivalPreview({db,settings,env,fetchImpl,clock,renderRecipe:crashed})).resolves.toEqual({generation:"retry_pending",notice:"idle"});
      expect(fetchImpl).not.toHaveBeenCalled();
      await expect(runSettledArrivalPreview({db,settings,env,fetchImpl,clock,renderRecipe})).resolves.toEqual({generation:"idle",notice:"idle"});
      await expect(runSettledArrivalPreview({db,settings,env,fetchImpl,clock:()=>new Date(time+6*60_000),renderRecipe})).resolves.toEqual({generation:"completed",notice:"accepted"});
      await expect(runSettledArrivalPreview({db,settings,env,fetchImpl})).resolves.toEqual({generation:"idle",notice:"idle"});
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      await db.exec("RESET ROLE; BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime;");
      const store=new ArrivalDelivery(db,"preview");
      expect(await store.download(id,owner,"pdf")).toBeNull();
      await db.query("select set_config('arrival_auto_preview.owner',$1,true)",[owner]);
      expect((await store.download(id,owner,"pdf"))?.subarray(0,5).toString()).toBe("%PDF-");
      expect((await store.download(id,owner,"png"))?.subarray(1,4).toString()).toBe("PNG");
      await db.exec("COMMIT");

      // Same QA queue model: an expired job cannot use the success notice, nor emit twice.
      const timeoutId="f0000000-0000-4000-8000-000000000003";
      await db.query(`insert into arrival_auto_preview.jobs(order_id,owner_id,event_id,paid_at,deadline,qa_trip)
        values($1,$2,'tran_QA_timeout',now()-interval '31 minutes',now()-interval '1 minute','{}')`,[timeoutId,owner]);
      await db.exec("SET ROLE goeast_arrival_preview_worker");
      const workerStore=new ArrivalDelivery(db,"preview");
      const expired=new Date();
      expect(await workerStore.expire(expired)).toBe(1);
      expect(await workerStore.claimCompletionNotice(expired,timeoutId)).toBeNull();
      const alert=await workerStore.claimTimeoutNotice(expired);
      expect(alert?.orderId).toBe(timeoutId);
      expect(await workerStore.claimTimeoutNotice(expired)).toBeNull();
      expect(await workerStore.recordTimeoutNotice(alert,"00000000-0000-4000-8000-000000000099",expired)).toBe(true);
      expect(await workerStore.claimTimeoutNotice(new Date(expired.getTime()+120000))).toBeNull();
      await db.exec("RESET ROLE; DELETE FROM arrival_auto_preview.jobs WHERE event_id='tran_QA_timeout';");

      await db.exec("BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime;");
      await db.query("INSERT INTO arrival_orders.blocks(transaction_id,event_id,reason) VALUES ('tran_test','evt_refund_test','refund.created')");
      await db.query("UPDATE arrival_orders.orders SET state='revoked' WHERE transaction_id='tran_test'");
      await db.exec("COMMIT");
      expect(await jobs()).toEqual([]);

      await db.transaction(async tx=>{
        await tx.exec("SET LOCAL ROLE goeast_arrival_orders_runtime");
        const origin=env.ARRIVAL_ORDERS_ORIGIN;
        const store=new ArrivalDelivery(tx,"preview");
        const read=async (uid:string|null,params="")=>{
          if(uid)await tx.query("select set_config('arrival_auto_preview.owner',$1,true)",[uid]);
          return automaticPreviewRead(new Request(origin+"/api/arrival-orders/automatic?id="+id+params),{
            origin,owner:uid,store:{
              status:(id,owner)=>automaticPreviewStatus(tx,store,id,owner),
              download:(id,owner,type)=>store.download(id,owner,type),
            },
          });
        };
        const refunded=await read(owner);
        expect(refunded.status).toBe(200);
        expect(refunded.headers.get("cache-control")).toBe("private, no-store");
        expect(await refunded.json()).toEqual({state:"refunded"});
        expect((await read(timeoutId)).status).toBe(404); // Wrong authenticated owner.
        expect((await read(null)).status).toBe(401);
        for(const file of ["pdf","png"])expect((await read(owner,"&file="+file)).status).toBe(404);
      });
      await db.query("UPDATE arrival_orders.blocks SET reason='dispute.created' WHERE transaction_id='tran_test'");
      expect(await automaticPreviewStatus(db,store,id,owner)).toEqual({state:"unavailable"});
    }
  }finally{await db.close();}
},20000);

it("arms only within verified preview settlement code, rejecting alternate modes and SKUs",async()=>{
  const db={query:()=>{throw Error("must not write");}};
  await expect(armArrivalTestSettlement(db,{mode:"live",origin:env.ARRIVAL_ORDERS_ORIGIN,testBuyer:owner,product:sku},env)).resolves.toBe(false);
  await expect(armArrivalTestSettlement(db,{mode:"test",origin:env.ARRIVAL_ORDERS_ORIGIN,testBuyer:owner,product:"prod_other"},env)).resolves.toBe(false);
});
