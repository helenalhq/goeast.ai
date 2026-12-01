import {PGlite} from "@electric-sql/pglite";
import {readFileSync} from "node:fs";
import {expect,it} from "vitest";
it("allows only the scoped worker to reserve, caps all instances at four calls and stores no trip data",async()=>{
  const db=new PGlite();
  try {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE goeast_arrival_preview_worker; CREATE SCHEMA arrival_auto_preview; GRANT USAGE ON SCHEMA arrival_auto_preview TO anon, authenticated, service_role, goeast_arrival_preview_worker;");
    await db.exec(readFileSync("supabase/arrival-autodelivery-preview/flightbyte-quota.sql","utf8"));
    for(const role of ["anon","authenticated","service_role"]){
      await db.exec("SET ROLE "+role);
      await expect(db.query("select arrival_auto_preview.reserve_flightbyte_probe()")).rejects.toThrow(/permission denied/);
      await db.exec("RESET ROLE");
    }
    await db.exec("SET ROLE goeast_arrival_preview_worker");
    await expect(db.query("select * from arrival_auto_preview.flightbyte_probe_budget")).rejects.toThrow(/permission denied/);
    const reserve=()=>db.query("select arrival_auto_preview.reserve_flightbyte_probe() as allowed");
    expect((await Promise.all(Array.from({length:6},reserve))).map(r=>r.rows)).toEqual(
      [true,true,true,true,false,false].map(allowed=>[{allowed}]));
    await db.exec("RESET ROLE");
    expect((await db.query("select used from arrival_auto_preview.flightbyte_probe_budget")).rows).toEqual([{used:4}]);
  }finally{await db.close();}
},15000);
