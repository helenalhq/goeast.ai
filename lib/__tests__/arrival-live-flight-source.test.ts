import {expect,it,vi} from "vitest";
import {liveArrivalFlightSource} from "../arrival-live-flight-source.mjs";
const time=new Date("2030-07-31T03:00:00Z");
const request={airport:"CAN",date:"2030-08-01",flight:"SQ850"};
const env={VERCEL_ENV:"production",ARRIVAL_ORDERS_MODE:"live",ARRIVAL_ORDERS_ORIGIN:"https://www.goeast.ai",
  ARRIVAL_LIVE_FLIGHT_SOURCE:"flightbyte",ARRIVAL_LIVE_FLIGHTBYTE_KEY:"isolated-not-a-real-key"};
const raw={flightKey:"SQ850:2030-08-01@SIN-CAN",carrier:{iata:"SQ"},alternates:[],fetchedAt:time.toISOString(),
  departure:{airport:{iata:"SIN"}},arrival:{airport:{iata:"CAN"},terminal:"2",times:{scheduledGate:{utc:"2030-08-01T04:10:00Z"}}},
  status:{phase:"scheduled",cancelled:false,diverted:false}};
it("has no fallback and touches neither quota nor provider unless the production scope is configured",async()=>{
 const reserve=vi.fn(async()=>true),fetcher=vi.fn(async()=>Response.json({}));
 for(const p of [{VERCEL_ENV:"preview"},{ARRIVAL_ORDERS_ORIGIN:"https://preview.goeast.ai"},{ARRIVAL_LIVE_FLIGHT_SOURCE:""},
   {ARRIVAL_LIVE_FLIGHTBYTE_KEY:""}]){
   const f=liveArrivalFlightSource({env:{...env,...p},reserve,fetcher,clock:()=>time});
   expect(await f(request)).toBeNull();
 }
 expect(reserve).not.toHaveBeenCalled();expect(fetcher).not.toHaveBeenCalled();
});
it("checks the requested date and both possible departure dates, preserving an explicit terminal",async()=>{
 const reserve=vi.fn(async()=>true);
 const fetcher=vi.fn(async(input:RequestInfo|URL)=>new URL(String(input)).pathname.endsWith("/2030-08-01")?Response.json(raw):new Response(null,{status:404}));
 const f=liveArrivalFlightSource({env,reserve,fetcher,clock:()=>time});
 expect(await f(request)).toMatchObject({kind:"date_specific",flight:"SQ850",terminal:"T2",date:request.date,localTime:"12:10"});
 expect(reserve).toHaveBeenCalledTimes(2);expect(fetcher).toHaveBeenCalledTimes(2);
 expect(await f({...request,date:"2030-08-07"})).toBeNull();
 expect(fetcher).toHaveBeenCalledTimes(2);
});
it("does not return a partial result when quota runs out, terminal is missing or flight is cancelled",async()=>{
 const reserve=vi.fn(async()=>true).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
 const fetcher=vi.fn(async()=>Response.json(raw));
 const f=liveArrivalFlightSource({env,reserve,fetcher,clock:()=>time});
 expect(await f(request)).toBeNull();expect(fetcher).toHaveBeenCalledTimes(1);
 for(const patch of [{arrival:{...raw.arrival,terminal:null}},{status:{...raw.status,cancelled:true}}]){
   const blocked=liveArrivalFlightSource({env,reserve:async()=>true,fetcher:async()=>Response.json({...raw,...patch}),clock:()=>time});
   expect(await blocked(request)).toBeNull();
 }
});
