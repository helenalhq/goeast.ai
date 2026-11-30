import {readFileSync} from "node:fs";
import {PGlite} from "@electric-sql/pglite";
import {expect,it} from "vitest";
import {normalizeTrip,validateQuote,reportTrip} from "../arrival-order-binding.mjs";
const trip={airport:"PEK",flight:"CA988",date:"2026-12-12",hotel:"Fictional Beijing Hotel",preferences:[],termsAccepted:true};
it("accepts listed non-Pudong arrivals and binds quote and report to the selected airport",()=>{
  const normalized=normalizeTrip(trip,"2026-11-30")!;
  expect(normalized.airport).toBe("PEK");
  expect(normalizeTrip({...trip,airport:"BJS"},"2026-11-30")).toBeNull();
  const quote={airport:"PEK",terminal:"T3",hotel:trip.hotel,localTime:"17:00",quoteExpires:"2026-12-01T01:00:00Z",dueAt:"2026-12-01T02:00:00Z"};
  const row={trip:normalized,verified:quote};
  expect(validateQuote(row,quote,"2026-12-01T00:00:00Z")).not.toBeNull();
  expect(validateQuote(row,{...quote,airport:"PKX"},"2026-12-01T00:00:00Z")).toBeNull();
  expect(validateQuote(row,{...quote,airport:undefined},"2026-12-01T00:00:00Z")).toBeNull();
  expect(reportTrip(row)).toMatchObject({airport:"PEK",terminal:"T3"});
});
it("widens the old schema to eight exact airports without changing an existing PVG row",async()=>{
  const db=new PGlite();
  try{
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE ROLE goeast_arrival_orders_runtime NOINHERIT;");
    await db.exec(readFileSync("supabase/arrival-orders/install.sql","utf8"));
    const record=(airport:unknown,n:number)=>db.query("INSERT INTO arrival_orders.orders(id,owner_id,trip,product,subtotal,currency,terms_version) VALUES ($1,'00000000-0000-0000-0000-000000000010',$2,'prod_Synthetic',1290,'USD','arrival-terms-v1')",[uuid(n),JSON.stringify(airport)]);
    function uuid(n:number){return "00000000-0000-0000-0000-"+String(n).padStart(12,"0");}
    await record({airport:"PVG"},1);
    await expect(record({airport:"SHA"},2)).rejects.toThrow(/check constraint/);
    const migration=readFileSync("supabase/arrival-orders/five-city-airports.sql","utf8");
    await db.exec(migration);
    await db.exec(migration);
    const codes=["SHA","PEK","PKX","CAN","CKG","TFU","CTU"];
    for(const [i,airport] of codes.entries())await record({airport},10+i);
    for(const invalid of [{airport:"BJS"},{airport:null},{},[]]){
      await expect(record(invalid,99)).rejects.toThrow(/check constraint/);
    }
    expect((await db.query("SELECT trip FROM arrival_orders.orders WHERE id=$1",[uuid(1)])).rows).toEqual([{trip:{airport:"PVG"}}]);
  }finally{await db.close();}
},15_000);
