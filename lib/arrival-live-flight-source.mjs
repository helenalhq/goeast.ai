import {createFlightByteLookup} from "./arrival-flightbyte-adapter.mjs";
const dayMs=86_400_000;
/** @param {{airport:string,flight:string,date:string}} _trip */
const unavailable=async _trip=>null;
/** @param {{env?:Readonly<Record<string,string|undefined>>,reserve?:()=>Promise<boolean>,fetcher?:typeof fetch,clock?:()=>Date}} options */
export function liveArrivalFlightSource({env=process.env,reserve,fetcher=fetch,clock=()=>new Date()}={}){
  const key=env.ARRIVAL_LIVE_FLIGHTBYTE_KEY;
  if(env.VERCEL_ENV!=="production"||env.ARRIVAL_ORDERS_MODE!=="live"||
    env.ARRIVAL_ORDERS_ORIGIN!=="https://www.goeast.ai"||env.ARRIVAL_LIVE_FLIGHT_SOURCE!=="flightbyte"||
    typeof key!=="string"||key.trim()!==key||key.length<16||key.length>256||typeof reserve!=="function")
    return unavailable;
  const lookup=createFlightByteLookup({key,fetcher,reserve,clock});
  /** @param {{airport:string,flight:string,date:string}} trip */
  const read=async trip=>{
    const n=+clock(), ahead=(Date.parse(trip?.date)-Math.floor((n+8*3_600_000)/dayMs)*dayMs)/dayMs;
    // This tier was only shown to be useful in a short window, not a general 30-day schedule feed.
    if(ahead!==1&&ahead!==2)return null;
    const r=await lookup({airport:trip.airport,flight:trip.flight,arrivalDate:trip.date});
    return r.kind==="verified"?r.flight:null;
  };
  return read;
}


// Bind only the dedicated site's server-side transaction; no client quota bypass.
export function liveFlightByteBudgetStore(transaction){
  return ()=>transaction(async client=>{
    const r=await client.query("select arrival_orders.reserve_live_flightbyte() as allowed");
    return r.rows[0]?.allowed===true;
  });
}
