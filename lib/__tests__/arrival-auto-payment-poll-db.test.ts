import {createHash} from "node:crypto";
import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import {expect,it} from "vitest";
import {armArrivalTestSettlement} from "../arrival-auto-payment-bridge.mjs";
import {applyArrivalPayment} from "../arrival-auto-payment-commit.mjs";
import {checkoutMetadata} from "../arrival-order-binding.mjs";
import {automaticPreviewStatus} from "../arrival-auto-preview-http.mjs";
import {ArrivalDelivery} from "../arrival-auto-delivery.mjs";
import {sql} from "../arrival-order-sql.mjs";

const id=(n:number)=>"f0000000-0000-4000-8000-"+String(n).padStart(12,"0");
const product="prod_6mUIh9LkfcmjyuSLmfByO";
const cfg={mode:"test",origin:"https://preview.goeast.ai",product,testBuyer:id(99)};
const env={...process.env,VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:cfg.origin,
  ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes"};
it.each([
  {airport:"PVG",flight:"ZZ0001",terminal:"T1"},
  {airport:"PKX",flight:"ZZ0004",terminal:"Main terminal"},
])("enrolls only an atomically bound $airport QA checkout, recovers settlement, and handles overdue",async(trip)=>{

  const db=new PGlite();
  try {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE goeast_arrival_orders_runtime");
    for(const p of ["arrival-orders/install","arrival-orders/notice-retry","arrival-orders/five-city-airports","arrival-autodelivery-preview/install","arrival-autodelivery-preview/reader",
      "arrival-autodelivery-preview/payment-bridge","arrival-autodelivery-preview/worker","arrival-autodelivery-preview/recovery-auth","arrival-autodelivery-preview/refund-poll-auth","arrival-autodelivery-preview/payment-poll","arrival-autodelivery-preview/pkx-test-settlement"]) {
      await db.exec(readFileSync("supabase/"+p+".sql","utf8"));
    }
    await db.exec(`create schema cron; create schema net;
      create table net.requests (url text, headers jsonb);
      create function cron.schedule(text,text,text) returns bigint language sql as $$ select 1::bigint $$;
      create function net.http_post(url text,body jsonb,headers jsonb,timeout_milliseconds integer)
      returns bigint language sql as $$ insert into net.requests values(url,headers) returning 1::bigint $$;`);
    await db.exec(readFileSync("supabase/arrival-autodelivery-preview/recovery-cron.sql","utf8"));
    const bind=async(n:number,owner:string,hotel:string,armed:boolean)=>{
      await db.query(`insert into arrival_orders.orders(id,owner_id,trip,product,subtotal,currency,terms_version,state,
        checkout_started_at,quote_expires,due_at,verified)
        values($1,$2,$3,$4,1290,'USD','test','quoted',now(),now()+interval '1 hour',now()+interval '2 hour',$5)`,
        [id(n),owner,{airport:trip.airport,flight:trip.flight,hotel,date:"2026-12-04",preferences:[]},product,{terminal:trip.terminal,localTime:"17:05"}]);
      await db.exec("BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime;");
      if(armed)expect(await armArrivalTestSettlement(db,cfg,env)).toBe(true);
      await db.query(sql.bindCheckout,[id(n),"ch_Test"+n,"https://example.test"]);
      await db.exec("COMMIT");
    };
    const marker="GOEAST INTERNAL QA - NOT A CUSTOMER";
    await bind(1,cfg.testBuyer,marker,true);
    await bind(2,id(98),marker,true);
    await bind(3,cfg.testBuyer,"Ordinary Hotel",true);
    await bind(4,cfg.testBuyer,marker,false);
    expect((await db.query("select order_id from arrival_auto_preview.checkout_probes")).rows).toEqual([{order_id:id(1)}]);
    await db.exec("SET ROLE goeast_arrival_orders_runtime");
    const absent={status:async()=>null};
    expect(await automaticPreviewStatus(db,absent,id(1),cfg.testBuyer,true)).toEqual({state:"awaiting_payment_confirmation"});
    expect(await automaticPreviewStatus(db,absent,id(1),cfg.testBuyer,false)).toBeNull();
    expect(await automaticPreviewStatus(db,absent,id(1),id(98),true)).toBeNull();
    expect(await automaticPreviewStatus(db,absent,id(3),cfg.testBuyer,true)).toBeNull();
    await db.query("update arrival_orders.orders set quote_expires=now()-interval '2 hours' where id=$1",[id(4)]);
    expect(await automaticPreviewStatus(db,absent,id(4),cfg.testBuyer,true)).toBeNull();
    await db.query("update arrival_orders.orders set checkout_started_at=null where id=$1",[id(4)]);
    expect(await automaticPreviewStatus(db,absent,id(4),cfg.testBuyer,true)).toBeNull();
    const claim=()=>db.query("select arrival_auto_preview.claim_checkout_probe($1) as id",[cfg.testBuyer]);
    expect((await claim()).rows).toEqual([{id:null}]);
    await expect(db.query("select * from arrival_auto_preview.checkout_probes")).rejects.toThrow(/permission denied/);
    await db.exec("RESET ROLE; select arrival_auto_preview.kick_recovery()");
    expect((await db.query("select url from net.requests")).rows).toEqual([]);
    await db.exec("update arrival_auto_preview.checkout_probes set next_check=now()-interval '1 second'; select arrival_auto_preview.kick_recovery()");
    expect((await db.query("select url from net.requests")).rows).toEqual([{url:"https://preview.goeast.ai/api/internal/arrival-preview-recovery"}]);
    await db.exec("SET ROLE goeast_arrival_orders_runtime");
    expect((await claim()).rows).toEqual([{id:id(1)}]);
    expect((await claim()).rows).toEqual([{id:null}]);
    await db.exec("RESET ROLE; SET ROLE goeast_arrival_preview_worker");
    await expect(claim()).rejects.toThrow(/permission denied/);
    await db.exec("RESET ROLE; update arrival_auto_preview.checkout_probes set next_check=now()-interval '1 second', stop_at=now(); SET ROLE goeast_arrival_orders_runtime");
    expect((await claim()).rows).toEqual([{id:null}]);
    await db.exec("RESET ROLE");
    for(const n of [5,6,7,8,9,10]){
      await bind(n,cfg.testBuyer,marker,true);
      await db.query("update arrival_orders.orders set checkout_started_at=now()-interval '45 minutes' where id=$1",[id(n)]);
    }
    for(const n of [9,10])await db.query(
      "update arrival_orders.orders set quote_expires=now()-interval '5 minutes' where id=$1",[id(n)]);
    const apply=async(n:number,age:number,reason:"paid"|"pending"|"blocked"|"expired"|"duplicate")=>{
      await db.exec("BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime;");
      const txn="tran_Test"+n, ord="ord_Test"+n;
      if(reason==="blocked")await db.query(sql.block,[txn,"evt_Test","refund.created"]);
      await db.query(sql.lockPayment,[txn]);
      const [row]=(await db.query<any>(sql.lock,[id(n)])).rows;
      const [time]=(await db.query<{at:Date}>("select now()-($1::int * interval '1 minute') as at",[age])).rows;
      const checkout={id:row.checkout_id,mode:"test",product,request_id:row.id,metadata:checkoutMetadata(row,cfg),
        status:"completed",order:{id:ord,type:"onetime",status:"paid",amount:1290,currency:"USD",product,transaction:txn}};
      const tx={id:txn,mode:"test",type:"payment",status:reason==="pending"?"pending":"paid",order:ord,amount:1290,amount_paid:1290,currency:"USD",created_at:time.at.toISOString()};
      const blocked=(await db.query(sql.getBlock,[txn])).rows.length>0;
      const result=await applyArrivalPayment(db,cfg,row,txn,checkout,tx,true,reason!=="duplicate",blocked,env);
      await db.exec("COMMIT");
      return {result,at:time.at};
    };
    expect((await apply(5,2,"pending")).result).toBe(false);
    const paid=await apply(5,3,"paid");
    expect(paid.result).toBe(true);
    expect((await apply(5,3,"duplicate")).result).toBe(false); // delayed signed path, same commit
    expect((await apply(6,3,"blocked")).result).toBe(false);
    const late=await apply(7,35,"paid");
    expect(late.result).toBe(true);
    expect((await apply(8,60,"expired")).result).toBe(false); // timestamp predates checkout
    const latePoll=await apply(9,3,"paid");
    const lateWebhook=await apply(10,3,"duplicate");
    expect(latePoll.result).toBe(false);
    expect(lateWebhook.result).toBe(false);
    expect((await apply(9,3,"duplicate")).result).toBe(false);
    expect((await db.query("select id,state,transaction_id,paid_at from arrival_orders.orders where id in ($1,$2) order by id",[id(9),id(10)])).rows)
      .toEqual([{id:id(9),state:"held",transaction_id:"tran_Test9",paid_at:latePoll.at},
        {id:id(10),state:"held",transaction_id:"tran_Test10",paid_at:lateWebhook.at}]);
    expect((await db.query(sql.queue)).rows).toContainEqual(expect.objectContaining({id:id(9),payment_exception:"late_charge_pending_resolution"}));
    await db.exec("BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime;");
    const missing={status:async()=>null};
    expect(await automaticPreviewStatus(db,missing,id(9),cfg.testBuyer)).toEqual({state:"payment_review"});
    expect(await automaticPreviewStatus(db,missing,id(9),id(98))).toBeNull();
    await db.query(sql.lockPayment,["tran_Test9"]);
    await db.query(sql.block,["tran_Test9","evt_Refund9","refund.created"]);
    await db.query(sql.revoke,["tran_Test9"]);
    // A refund event blocks delivery; it is not proof that the late charge was refunded in full.
    expect(await automaticPreviewStatus(db,missing,id(9),cfg.testBuyer)).toEqual({state:"payment_review"});
    await db.exec("COMMIT;");
    expect((await db.query("select state from arrival_orders.orders where id=$1",[id(9)])).rows).toEqual([{state:"revoked"}]);
    expect((await db.query("select order_id,state,paid_at,deadline from arrival_auto_preview.jobs order by order_id")).rows).toEqual([
      {order_id:id(5),state:"generating",paid_at:paid.at,deadline:new Date(+paid.at+30*60000)},
      {order_id:id(7),state:"generating",paid_at:late.at,deadline:new Date(+late.at+30*60000)},
    ]);
    expect((await db.query("select id,state from arrival_orders.orders where id in ($1,$2,$3,$4) order by id",[5,6,7,8].map(id))).rows)
      .toEqual([{id:id(5),state:"paid"},{id:id(6),state:"revoked"},{id:id(7),state:"paid"},{id:id(8),state:"held"}]);
    expect((await db.query("select order_id from arrival_orders.notices order by order_id")).rows)
      .toEqual([{order_id:id(5)},{order_id:id(7)}]);
    const delivery=new ArrivalDelivery(db,"preview");
    await db.exec("SET ROLE goeast_arrival_preview_worker");
    expect(await delivery.expire(new Date(),id(7))).toBe(1);
    expect(await delivery.claimCompletionNotice(new Date(),id(7))).toBeNull();
    expect(await delivery.readSettledQATrip(id(5))).toMatchObject({airport:trip.airport,flight:trip.flight,terminal:trip.terminal});
    expect((await delivery.claimTimeoutNotice(new Date()))?.orderId).toBe(id(7));
    if(trip.airport==="PKX"){
      const now=new Date();
      const claim=await delivery.claim(now,id(5));
      expect(claim).toBeTruthy();
      const packed=(data:Buffer)=>({data,sha256:createHash("sha256").update(data).digest("hex")});
      const files={pdf:packed(Buffer.from("%PDF-1.7 fixture")),png:packed(Buffer.from([137,80,78,71,13,10,26,10,0]))};
      expect(await delivery.complete(claim!,now,files)).toBe(true);
      const notice=await delivery.claimCompletionNotice(now,id(5));
      expect(notice).toBeTruthy();
      expect(await delivery.recordCompletionNotice(notice!,id(75),now)).toBe(true);
      expect(await delivery.claimCompletionNotice(new Date(),id(5))).toBeNull();
      await db.exec("RESET ROLE; BEGIN; SET LOCAL ROLE goeast_arrival_orders_runtime;");
      await db.query("select set_config('arrival_auto_preview.owner',$1,true)",[cfg.testBuyer]);
      expect(await delivery.download(id(5),cfg.testBuyer,"pdf")).toEqual(files.pdf.data);
      expect(await delivery.download(id(5),id(98),"pdf")).toBeNull();
      await db.query(sql.block,["tran_Test5","evt_Refund","refund.created"]);
      await db.query(sql.revoke,["tran_Test5"]);
      expect(await delivery.download(id(5),cfg.testBuyer,"pdf")).toBeNull();
      await db.exec("COMMIT;");
    }
  } finally {await db.close();}
},20000);
