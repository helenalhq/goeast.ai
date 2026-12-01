// Immutable synthetic data. Never use to fulfil an actual traveler order.
import { checkAutomaticArrival } from "./arrival-automation.mjs";

const now=new Date("2026-12-01T00:00:00Z"), date="2026-12-04", checked="2026-11-30";
const source=name=>({name,url:"https://example.test/"+name,checkedAt:"2026-11-30T23:00:00.000Z",validThrough:"2026-12-10"});
const cases=[
  ["PVG","T2","23:30"], ["SHA","T1","00:05"], ["PEK","T3","00:05"], ["PKX","Main terminal","00:05"],
  ["CAN","T3","00:05"], ["CKG","T3A","00:05"], ["TFU","T1","00:05"], ["CTU","T2","00:05"],
].map(([airport,terminal,localTime],i)=>({airport,terminal,localTime,flight:"ZZ000"+(i+1),
  orderId:(i+1)+"3797201-764b-4fae-902e-0267d22cd96c"}));
export const ARRIVAL_PREVIEW_FIXTURES=Object.freeze(cases.map(c=>Object.freeze(c)));

export function arrivalPreviewRecipe(orderId){
  const c=ARRIVAL_PREVIEW_FIXTURES.find(item=>item.orderId===orderId);
  if(!c) return null;
  const hotelName="QA Fictional Hotel "+c.airport;
  const trip={airport:c.airport,date,flight:c.flight,hotel:hotelName,preferences:["no_mobile_data"]};
  const flight={...trip,terminal:c.terminal,localTime:c.localTime,kind:"date_specific",status:"scheduled",source:source("fictional-flight")};
  const hotel={airport:c.airport,name:hotelName,addressEnglish:"1 Fictional Road — not a real address",
    cnAddress:"虚构测试地址，不可用于出行",cnPrompt:"仅供测试，请勿用于实际出行",hotelPhone:"000 000 0000",source:source("fictional-hotel")};
  const taxi={airport:c.airport,terminal:c.terminal,forDate:c.airport==="PVG"?"2026-12-05":date,mode:"taxi",lastBoarding:null,
    steps:["QA only: identify the terminal signs.","QA only: locate the staffed queue.","QA only: show the test address card."],source:source("fictional-taxi")};
  const data={flights:[flight],hotels:[hotel],routes:[taxi]};
  const result=checkAutomaticArrival(trip,data,now);
  if(result.status!=="ready")throw Error(c.airport+": "+result.reason);
  for(const [kind,bad,reason] of [
    ["hotel",{...data,hotels:[hotel,{...hotel,cnAddress:"另一个虚构测试地址"}]},"hotel_ambiguous"],
    ["late route",{...data,routes:[{...taxi,forDate:"2026-12-03"}]},"route_unverified"],
  ]){
    if(checkAutomaticArrival(trip,bad,now).reason!==reason)throw Error("Allowed incompatible "+kind);
  }
  const {airport,...packetTrip}=result.trip;
  const recipe={orderId:c.orderId,version:1,purpose:"qa",trip:airport==="PVG"?packetTrip:{...packetTrip,airport},
    decision:"AUTOMATED QA FIXTURE. Illustrates a taxi-first late-arrival plan. Do not travel using this sample.",
    steps:result.route.steps,preferencePlans:{no_mobile_data:"QA example: save the report and address card before flying."},
    fallbacks:[{when:"If signage changes",action:"QA example: follow posted signs and ask a staffed desk."},
      {when:"If payment is unavailable",action:"QA example: verify available payment options before boarding."}],
    checklist:["This report cannot be used as real travel guidance.","Review the example output structure only."],
    boundary:"Fictional flight, address and timing. No live sources, no customer order and no payment.",
    addressEnglish:hotel.addressEnglish,cnAddress:hotel.cnAddress,cnPrompt:hotel.cnPrompt,hotelPhone:hotel.hotelPhone,
    phrases:[{en:"This is only a test.",zh:"这只是测试。"},
      {en:"Where is the service desk?",zh:"请问服务台在哪里？"}],
    sources:Object.entries(result.sources).map(([kind,item])=>({kind,name:item.name,url:item.url,checked,finding:"Synthetic QA evidence. No travel claims."}))};
  return {recipe, expectedExitLocal:result.expectedExitLocal};
}
