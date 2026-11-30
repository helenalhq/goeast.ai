import airports from "./arrival-airports.json" with {type:"json"};
import pack from "./arrival-airport-knowledge.json" with {type:"json"};

// Stable research suggestions are not itinerary evidence. No flight, hotel,
// dispatch or quotes get a timestamp or release approval from this catalog.
export function airportResearch(airport,now=new Date(),terminal){
  const result={airport,customerCheckoutReady:false,facts:[],checkedOn:pack.checkedOn,reviewBy:pack.reviewBy};
  if(!Object.hasOwn(airports,airport)||!Object.hasOwn(pack.airports,airport))return {...result,status:"airport_unknown"};
  if(terminal!==undefined&&!airports[airport].terminals.includes(terminal))return {...result,status:"terminal_unknown"};
  if(!Number.isFinite(+now))return {...result,status:"refresh_required"};
  const local=new Date(+now+8*3_600_000).toISOString().slice(0,10);
  if(local<pack.checkedOn||local>=pack.reviewBy)return {...result,status:"refresh_required"};
  const facts=pack.airports[airport].filter(f=>terminal===undefined||f.terminal===null||f.terminal===terminal);
  return {...result,status:facts.length?"research_available":"terminal_unverified",facts};
}
