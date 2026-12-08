export const cities = ["Shanghai","Beijing","Guangzhou","Chongqing","Chengdu"];
export const airports: Record<string,string> = {PVG:"Shanghai",SHA:"Shanghai",PEK:"Beijing",PKX:"Beijing",CAN:"Guangzhou",CKG:"Chongqing",CTU:"Chengdu",TFU:"Chengdu"};
export const stations = ["Shanghai Hongqiao", "Shanghai Railway Station", "Beijing South", "Guangzhou South", "Chongqing North", "Chengdu East", "Other"];
export const tripCheckPrice = "US$19.90";
export type Trip = {cities:string[]; arrivalDate:string; arrivalTime:string; airport:string; endDate:string; hotel:string; station:string; departureDate:string; onwardTime:string};
export const exampleTrip:Trip = {cities:["Shanghai","Chengdu"],arrivalDate:"2030-04-07",arrivalTime:"10:30",airport:"PVG",endDate:"2030-04-11",hotel:"Example Hotel (branch not specified)",station:"Shanghai Hongqiao",departureDate:"2030-04-07",onwardTime:"12:00"};
export const airLink = "https://www.shairport.com/ensh/syt/index.html";
export const airLinkLocal = "https://www.shairport.com/syt/index.html";
type Finding = {id:string; priority:"Change first"|"Check before booking"|"Backup"; title:string; detail:string; source?:string};
type Result = {state:"invalid"|"hold"|"review"; findings:Finding[]; checkoutAllowed:false; message:string};
const day = (d:string) => {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return NaN;
  const n=Date.parse(d+"T00:00:00Z");
  return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===d?n:NaN;
};
const minutes = (t:string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? Number(t.slice(0,2))*60+Number(t.slice(3)):NaN;
const finish = (state:Result["state"], message:string, findings:Finding[]=[]):Result => ({state,message,findings,checkoutAllowed:false});
export function reviewTrip(p:Trip):Result {
  const first=day(p.arrivalDate),end=day(p.endDate),arrive=minutes(p.arrivalTime);
  if(![first,end,arrive].every(Number.isFinite)||end<first||!Object.hasOwn(airports,p.airport)||!p.cities.length)
    return finish("invalid","Check the travel dates, landing time, airport and first city.");
  if(p.cities.length>3||p.cities.some(c=>!cities.includes(c))||new Set(p.cities).size!==p.cities.length||end-first>6*86400000)
    return finish("hold","This preview covers up to three different listed cities and seven calendar days. Nothing has been charged.");
  if(airports[p.airport]!==p.cities[0]) return finish("invalid","The first city does not match the arrival airport.");
  const findings:Finding[]=[];
  if(p.station){
    const departure=day(p.departureDate),leave=minutes(p.onwardTime);
    const gap=(departure-first)/60000+leave-arrive;
    if(!Number.isFinite(gap)||gap<=0||departure>end)
      return finish("invalid","The train must be after landing and within this itinerary. Use the actual train departure date for overnight transfers.");
    if(p.airport!=="PVG"||p.station!=="Shanghai Hongqiao")
      return finish("hold","This preview can compare only the Pudong Airport → Shanghai Hongqiao railway station connection. Other connections cannot be verified here.");
    if(gap<180) findings.push({id:"transfer-tight",priority:"Change first",title:"Do not rely on this connection",detail:"Your planned times leave "+gap+" minutes from touchdown to train departure. Allow for immigration, bags, travel to Hongqiao and railway checks. Move the train later or plan an overnight stop. Three hours is a conservative screening threshold, not a guarantee.",source:airLink});
    else findings.push({id:"cross-hub",priority:"Check before booking",title:"Pudong and Hongqiao are different hubs",detail:"The planner allows "+gap+" minutes, but ground transfer, queues and the railway gate cutoff are not verified. Check the official timetable and keep a later train option.",source:airLink});
  }
  if(p.airport==="PVG"&&arrive>=21*60) findings.push({id:"late-ground",priority:"Backup",title:"Keep a late-night fallback",detail:"Do not rely on catching the airport link after a late flight. The airport's English and Chinese pages list different last-train times; confirm for your date and have a taxi and hotel check-in fallback.",source:airLinkLocal});
  findings.push({id:"hotel-unverified",priority:"Check before booking",title:"Verify the exact hotel branch",detail:p.hotel.trim()?"Match the full property name and street address to your confirmation before saving a Chinese address card. This preview does not validate the branch.":"Add the hotel branch from your booking before you rely on a driver address card."});
  return finish("review","Preliminary checks from your planned times. Actual schedules, seat availability, and hotel branches are not confirmed.",findings);
}
