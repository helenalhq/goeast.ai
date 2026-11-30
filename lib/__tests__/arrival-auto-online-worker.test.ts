import { expect,it } from "vitest";
import { makeSettledQAPacket, previewWorkerConnection } from "../arrival-auto-online-worker.mjs";
const id="f0000000-0000-4000-8000-000000000001";
const project="prmwojrejszfdmoqebxb";
const env={...process.env,VERCEL_ENV:"preview",ARRIVAL_ORDERS_MODE:"test",ARRIVAL_ORDERS_ORIGIN:"https://preview.goeast.ai",ARRIVAL_ORDERS_DB_PROJECT:project,ARRIVAL_AUTO_PREVIEW_SETTLEMENT:"yes",
  ARRIVAL_AUTO_PREVIEW_WORKER_DB_URL:"postgresql://goeast_arrival_preview_worker."+project+":example@aws-1-ap-southeast-1.pooler.supabase.com:6543/postgres"};
it("rejects anything but the independently scoped worker in the exact Preview database",()=>{
  expect(previewWorkerConnection(env)?.port).toBe(6543);
  for(const patch of [{VERCEL_ENV:"production"},{ARRIVAL_AUTO_PREVIEW_WORKER_DB_URL:env.ARRIVAL_AUTO_PREVIEW_WORKER_DB_URL.replace(project,"vdmpcrgpvjeuozbalbpt")},
    {ARRIVAL_AUTO_PREVIEW_WORKER_DB_URL:env.ARRIVAL_AUTO_PREVIEW_WORKER_DB_URL+"?sslmode=disable"}]){
    expect(previewWorkerConnection({...env,...patch})).toBeNull();
  }
});
it("makes a QA-only packet bound to the settled order and its quoted itinerary",()=>{
  const qaTrip={date:"2026-12-04",flight:"ZZ0001",hotel:"GOEAST INTERNAL QA - NOT A CUSTOMER",terminal:"T1",localTime:"17:05",preferences:["extra_luggage"]};
  const result=makeSettledQAPacket(id,qaTrip);
  expect(result).toMatchObject({orderId:id,purpose:"qa",trip:qaTrip,preferencePlans:{extra_luggage:expect.any(String)}});
  expect(makeSettledQAPacket(id,{...qaTrip,hotel:"Real Hotel"})).toBeNull();
  expect(makeSettledQAPacket(id,{...qaTrip,preferences:["unrecognized"]})).toBeNull();
});
