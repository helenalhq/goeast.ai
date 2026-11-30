// One bounded invocation. Never accepts a caller-provided order or recipient.
import pg from "pg";
import { SUPABASE_PROD_ROOT_2021_CA } from "../lib/decision-supabase-ca.ts";
import { previewWorkerConnection, runSettledArrivalPreview } from "../lib/arrival-auto-online-worker.mjs";
import { arrivalNoticeSettings } from "../lib/arrival-live-release.ts";

const env=process.env, conn=previewWorkerConnection(env);
if(!conn) throw Error("Dedicated GoEast Preview worker settings are incomplete");
const {checkServerIdentity,...connection}=conn;
const settings=arrivalNoticeSettings("test",env.ARRIVAL_ORDERS_ORIGIN,env);
if(!settings) throw Error("Existing Preview QA notice settings are required");
const pool=new pg.Pool({...connection,ssl:{ca:SUPABASE_PROD_ROOT_2021_CA,rejectUnauthorized:true,checkServerIdentity},
  max:1,connectionTimeoutMillis:5000,statement_timeout:5000,query_timeout:7500});
try {
  const outcome=await runSettledArrivalPreview({db:pool,settings,env});
  console.log(JSON.stringify(outcome));
} catch {
  console.error("GoEast Preview worker did not complete; see the QA queue.");
  process.exitCode=1;
} finally { await pool.end(); }
