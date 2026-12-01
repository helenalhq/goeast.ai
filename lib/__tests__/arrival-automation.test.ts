import { expect, it } from "vitest";
import { checkAutomaticArrival } from "../arrival-automation.mjs";

const now=new Date("2026-12-01T00:00:00Z");
const checkedAt="2026-11-30T23:00:00.000Z";
const until="2026-12-10";
const source=(name:string)=>({name,url:"https://example.test/"+name,checkedAt,validThrough:until});
function fixture(airport:"PVG"|"PKX"){
  const terminal=airport==="PVG"?"T2":"Main terminal";
  const trip={airport,date:"2026-12-04",flight:"ZZ0001",hotel:"Fictional Hotel Central",preferences:[]};
  const flight={airport,terminal,date:trip.date,flight:trip.flight,localTime:"23:30",kind:"date_specific",status:"scheduled",source:source("flight")};
  const hotel={airport,name:trip.hotel,addressEnglish:"1 Fictional Road",cnAddress:"测试路一号",cnPrompt:"请送我去测试酒店",hotelPhone:"000 000 0000",source:source("hotel")};
  const transport={airport,terminal,forDate:"2026-12-05",mode:"taxi",lastBoarding:null,source:source("official-taxi"),steps:["Find taxi signs","Use staffed queue","Show the address"]};
  return {trip,evidence:{flights:[flight],hotels:[hotel],routes:[transport]},flight,hotel,transport};
}

it.each(["PVG","PKX"] as const)("builds exact, late arrival context for %s with verified source records",airport=>{
  const {trip,evidence}=fixture(airport);
  const r=checkAutomaticArrival(trip,evidence,now);
  expect(r).toMatchObject({status:"ready",trip:{airport,date:trip.date,flight:trip.flight,hotel:trip.hotel},route:{mode:"taxi"}});
});

it("never guesses the hotel branch or the terminal when evidence conflicts",()=>{
  const {trip,evidence,flight,hotel}=fixture("PVG");
  expect(checkAutomaticArrival(trip,{...evidence,hotels:[hotel,{...hotel,cnAddress:"另一家酒店"}]},now)).toMatchObject({reason:"hotel_ambiguous"});
  expect(checkAutomaticArrival(trip,{...evidence,flights:[flight,{...flight,terminal:"T1"}]},now)).toMatchObject({reason:"flight_ambiguous"});
});

it("rejects stale, future-dated, expired, or missing evidence",()=>{
  const {trip,evidence,flight}=fixture("PKX");
  for(const patch of [{checkedAt:"2026-11-29T00:00:00Z"},{checkedAt:"2026-12-01T00:01:00Z"},{validThrough:"2026-12-03"}]){
    expect(checkAutomaticArrival(trip,{...evidence,flights:[{...flight,source:{...flight.source,...patch}}]},now)).toMatchObject({reason:"flight_unverified"});
  }
  expect(checkAutomaticArrival(trip,{...evidence,routes:[]},now)).toMatchObject({reason:"route_unverified"});
});

it("does not recommend transit before the traveler clears arrivals or another airport's fallback",()=>{
  const {trip,evidence,transport}=fixture("PKX");
  const wrongAirport={...transport,airport:"PVG"};
  const earlyTrain={...transport,mode:"rail",lastBoarding:"23:55"};
  expect(checkAutomaticArrival(trip,{...evidence,routes:[earlyTrain,wrongAirport]},now)).toMatchObject({reason:"route_unverified"});
  expect(checkAutomaticArrival({...trip,airport:"SZX"},evidence,now)).toMatchObject({reason:"airport_not_supported"});
});

it.each(["cancelled","diverted","unknown",undefined])("does not release a flight in state %s even when its time and terminal look valid",status=>{
  const {trip,evidence,flight}=fixture("PVG");
  expect(checkAutomaticArrival(trip,{...evidence,flights:[{...flight,status}]},now)).toMatchObject({status:"unsupported",reason:"flight_status_unverified"});
});

it("rejects a timetable entry even when recaptured today, and never ignores contrary operational evidence",()=>{
  const {trip,evidence,flight}=fixture("PVG");
  expect(checkAutomaticArrival(trip,{...evidence,flights:[{...flight,status:"scheduled",kind:"seasonal_timetable"}]},now)).toMatchObject({status:"unsupported",reason:"flight_status_unverified"});
  expect(checkAutomaticArrival(trip,{...evidence,flights:[{...flight,status:"scheduled",kind:"date_specific"},{...flight,status:"cancelled",kind:"date_specific"}]},now)).toMatchObject({status:"unsupported",reason:"flight_ambiguous"});
});
