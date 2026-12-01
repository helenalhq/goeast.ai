import { PGlite } from "@electric-sql/pglite";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect,it,vi } from "vitest";
import { handlePreviewRecovery } from "../arrival-auto-recovery.mjs";

const path="https://preview.goeast.ai/api/internal/arrival-preview-recovery";
const token="a".repeat(64);
const env={...process.env,VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes",
  ARRIVAL_ORDERS_DB_PROJECT:"prmwojrejszfdmoqebxb",ARRIVAL_ORDERS_ORIGIN:"https://preview.goeast.ai"};
const req=(url=path,authorization="Bearer "+token)=>new Request(url,{method:"POST",headers:{authorization}});
it("rejects production, another database, off-host, query or invalid token before calling the worker",async()=>{
  const run=vi.fn(async()=>false);
  for (const bad of [{VERCEL_ENV:"production"},{ARRIVAL_ORDERS_DB_PROJECT:"vdmpcrgpvjeuozbalbpt"}])
    expect((await handlePreviewRecovery(req(),{env:{...env,...bad},run})).status).toBe(404);
  expect((await handlePreviewRecovery(req(path.replace("preview.","www.")),{env,run})).status).toBe(404);
  expect((await handlePreviewRecovery(req(path+"?x"),{env,run})).status).toBe(404);
  expect((await handlePreviewRecovery(req(path,"Bearer bad"),{env,run})).status).toBe(401);
  expect(run).not.toHaveBeenCalled();
  expect((await handlePreviewRecovery(req(),{env,run})).status).toBe(401);
  expect(run).toHaveBeenCalledWith(token);
  const success=await handlePreviewRecovery(req(),{env,run:async()=>true});
  expect(success.status).toBe(200);
  expect(success.headers.get("cache-control")).toBe("no-store");
});
it("lets the scoped worker consume a recovery token once, without reading or modifying the token table",async()=>{
  const db=new PGlite();
  try{
    await db.exec("CREATE SCHEMA arrival_auto_preview; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE goeast_arrival_preview_worker; GRANT USAGE ON SCHEMA arrival_auto_preview TO goeast_arrival_preview_worker");
    await db.exec(readFileSync("supabase/arrival-autodelivery-preview/recovery-auth.sql","utf8"));
    const digest=(x:string)=>createHash("sha256").update(x).digest("hex");
    await db.query("INSERT INTO arrival_auto_preview.recovery_tokens(digest,expires_at) VALUES (decode($1,'hex'),now()+interval '1 minute'),(decode($2,'hex'),now()-interval '1 minute')",[digest(token),digest("b".repeat(64))]);
    await db.exec("SET ROLE goeast_arrival_preview_worker");
    const consume=async (value:string)=>(await db.query("select arrival_auto_preview.consume_recovery_token($1) as allowed",[value])).rows[0];
    await expect(consume("b".repeat(64))).resolves.toEqual({allowed:false});
    await expect(consume(token)).resolves.toEqual({allowed:true});
    await expect(consume(token)).resolves.toEqual({allowed:false});
    await expect(db.query("select digest from arrival_auto_preview.recovery_tokens")).rejects.toThrow(/permission denied/);
  }finally{await db.close();}
},15000);

it("only schedules due settled fixtures and sends a single-use credential to the exact Preview origin",async()=>{
  const db=new PGlite();
  try{
    await db.exec(`
      CREATE SCHEMA arrival_auto_preview; CREATE SCHEMA cron; CREATE SCHEMA net;
      CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE goeast_arrival_preview_worker;
      CREATE TABLE arrival_auto_preview.jobs(qa_trip jsonb,event_id text,state text,paid_at timestamptz,deadline timestamptz,
      lease_until timestamptz,refund_checked_at timestamptz,notice_receipt uuid,notice_retry_after timestamptz,notice_first_attempt timestamptz);
      CREATE TABLE cron.test_calls(name text, cadence text, command text);
      CREATE FUNCTION cron.schedule(text,text,text) RETURNS int LANGUAGE SQL AS
        $$ INSERT INTO cron.test_calls VALUES($1,$2,$3); SELECT 1 $$;
      CREATE TABLE net.test_calls(url text,body jsonb,headers jsonb);
      CREATE FUNCTION net.http_post(url text,body jsonb,headers jsonb,timeout_milliseconds int) RETURNS int LANGUAGE SQL AS
        $$ INSERT INTO net.test_calls VALUES($1,$2,$3); SELECT 1 $$;
    `);
    for(const file of ["recovery-auth.sql","recovery-cron.sql"])await db.exec(readFileSync("supabase/arrival-autodelivery-preview/"+file,"utf8"));
    expect((await db.query("select * from cron.test_calls")).rows).toEqual([{name:"goeast-arrival-qa-recovery",cadence:"* * * * *",command:"select arrival_auto_preview.kick_recovery()"}]);
    await db.exec(`INSERT INTO arrival_auto_preview.jobs(qa_trip,event_id,state,paid_at,deadline,lease_until) VALUES
      (null,'tran_other','generating',now(),now()+interval '25 min',null),
      ('{}','tran_QA_leased','generating',now(),now()+interval '25 min',now()+interval '4 min')`);
    await db.exec("SELECT arrival_auto_preview.kick_recovery()");
    expect((await db.query("select * from net.test_calls")).rows).toEqual([]);
    await db.exec("UPDATE arrival_auto_preview.jobs SET lease_until=now()-interval '1 second' where event_id='tran_QA_leased'; SELECT arrival_auto_preview.kick_recovery()");
    const {rows:[call]}=await db.query<{url:string;body:object;headers:{Authorization:string}}>("select * from net.test_calls");
    expect(call).toMatchObject({url:path,body:{}});
    await db.exec("DELETE FROM net.test_calls; UPDATE arrival_auto_preview.jobs SET state='timed_out', deadline=now()-interval '1 sec' WHERE event_id='tran_QA_leased'; SELECT arrival_auto_preview.kick_recovery()");
    expect((await db.query("select url from net.test_calls")).rows).toEqual([{url:path}]);
    await db.exec("DELETE FROM net.test_calls; UPDATE arrival_auto_preview.jobs SET notice_receipt='f0000000-0000-4000-8000-000000000003' WHERE event_id='tran_QA_leased'; SELECT arrival_auto_preview.kick_recovery()");
    expect((await db.query("select url from net.test_calls")).rows).toEqual([]);
    expect(call.headers.Authorization).toMatch(/^Bearer [a-f0-9]{64}$/);
    expect((await db.query("select arrival_auto_preview.consume_recovery_token($1) as allowed",[call.headers.Authorization.slice(7)])).rows).toEqual([{allowed:true}]);
  }finally{await db.close();}
},15000);
