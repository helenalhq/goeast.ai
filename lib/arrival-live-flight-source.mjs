import {createFlightByteLookup} from "./arrival-flightbyte-adapter.mjs";
const dayMs=86_400_000;
/** @param {{airport:string,flight:string,date:string}} _trip */
const unavailable=async _trip=>null;
/** @param {{env?:Readonly<Record<string,string|undefined>>,reserve?:()=>Promise<boolean>,fetcher?:typeof fetch,clock?:()=>Date}} options */
export function liveArrivalFlightSource({env=process.env,reserve=async()=>true,fetcher=fetch,clock=()=>new Date()}={}){
  const key=env.ARRIVAL_LIVE_FLIGHTBYTE_KEY;
  if(env.VERCEL_ENV!=="production"||env.ARRIVAL_ORDERS_MODE!=="live"||
    env.ARRIVAL_ORDERS_ORIGIN!=="https://www.goeast.ai"||env.ARRIVAL_LIVE_FLIGHT_SOURCE!=="flightbyte"||
    typeof key!=="string"||key.trim()!==key||key.length<16||key.length>256||typeof reserve!=="function")
    return unavailable;
  const lookup=createFlightByteLookup({key,fetcher,reserve,clock});
  /** @param {{airport:string,flight:string,date:string}} trip */
  const read=async trip=>{
    const n=+clock(), ahead=(Date.parse(trip?.date)-Math.floor((n+8*3_600_000)/dayMs)*dayMs)/dayMs;
    // Ground coverage is checked before lookup. Let dated provider evidence, not an
    // app-defined two-day window, determine whether a future flight is verifiable.
    if(!Number.isInteger(ahead)||ahead<1)return null;
    const r=await lookup({airport:trip.airport,flight:trip.flight,arrivalDate:trip.date});
    return r.kind==="verified"?r.flight:null;
  };
  return read;
}



// Cache only public flight evidence; never store a buyer's hotel or order details.
// No synthetic quota: FlightByte rejects requests at the limits of its own plan.
/** @param {{lookup:ReturnType<typeof liveArrivalFlightSource>,clock?:()=>number}} options */
export function reuseLiveFlightChecks({lookup,clock=Date.now}){
  /** @type {Map<string,{until:number,result:NonNullable<Awaited<ReturnType<typeof lookup>>>}>} */
  const cache=new Map();
  /** @type {Map<string,ReturnType<typeof lookup>>} */
  const pending=new Map();
  const busy=new Set();
  /** @type {Map<string,number>} */
  const lastAttempt=new Map();
  /** @param {string} owner @param {Parameters<typeof lookup>[0]} trip */
  return async (owner,trip)=>{
    const key=JSON.stringify([trip.airport,trip.date,trip.flight]);
    const now=clock(), saved=cache.get(key);
    if(saved?.until>now)return saved.result;
    cache.delete(key);
    if(pending.has(key))return pending.get(key);
    // Prevent a single account from starting multiple simultaneous/rapid distinct lookups
    // in this instance. FlightByte's real allowance is enforced across all instances.
    if(busy.has(owner)||(lastAttempt.get(owner)??-Infinity)+2_000>now)return null;
    if(lastAttempt.size>=256)lastAttempt.delete(lastAttempt.keys().next().value);
    lastAttempt.set(owner,now);
    busy.add(owner);
    const request=Promise.resolve().then(()=>lookup(trip));
    pending.set(key,request);
    try{
      const result=await request;
      const until=Math.min(clock()+60_000,Date.parse(result?.source?.checkedAt??"")+90_000);
      if(result&&until>clock()){
        if(cache.size>=256)cache.delete(cache.keys().next().value);
        cache.set(key,{until,result});
      }
      return result;
    } finally {pending.delete(key);busy.delete(owner);}
  };
}

/** @type {{fetcher:typeof fetch,checks:ReturnType<typeof reuseLiveFlightChecks>}|undefined} */
let shared;
export function sharedLiveFlightChecks(){
  if(shared?.fetcher!==fetch)shared={fetcher:fetch,checks:reuseLiveFlightChecks({lookup:liveArrivalFlightSource()})};
  return shared.checks;
}
