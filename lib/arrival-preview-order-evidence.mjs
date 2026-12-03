import {allowAutomaticPreview,ARRIVAL_AUTO_PREVIEW_ORIGIN} from "./arrival-auto-preview-http.mjs";
import {selectFlightEvidence} from "./arrival-provider-policy.mjs";
import {checkAutomaticArrival} from "./arrival-automation.mjs";

import {findPreviewArrivalProfile,previewEvidenceAirports} from "./arrival-preview-ground-profiles.mjs";

const hold=reason=>({state:"hold",reason,checkoutAllowed:false});

/** @param {{test:boolean,origin:string,fixture:boolean}} context */
export function previewRealCheckoutBlocked({test,origin,fixture}){
  // Unverified real-input trips must not get a checkout, including operator
  // quotes, pre-existing checkout links on our own route, and flag outages.
  return test&&origin===ARRIVAL_AUTO_PREVIEW_ORIGIN&&!fixture;
}

/** @param {{test:boolean,origin:string,fixture:boolean}} context
 * @param {Record<string,string|undefined>} env */
export function previewRealOrder(context,env){
  return previewRealCheckoutBlocked(context)&&allowAutomaticPreview(env)&&env.ARRIVAL_FLIGHTBYTE_PREVIEW_PROBE==="yes";
}

/** @param {any} trip Persisted, buyer-owned Preview itinerary.
 * @param {{clock?:()=>Date,lookup:(q:any)=>Promise<any>}} options */
export async function checkPreviewOrderEvidence(trip,{clock=()=>new Date(),lookup}){
  if(!previewEvidenceAirports.includes(trip?.airport))return hold("airport_unverified");
  const profile=findPreviewArrivalProfile(trip.airport,trip.hotel);
  if(!profile)return hold("hotel_unverified");
  if(!("hotelSource" in profile)||!profile.route)return hold("route_unverified");
  const {cnName,cnAddress,cnPrompt,hotelPhone,addressEnglish,hotelSource,route}=profile;
  const {checkedAt,validThrough}=route.source;
  const now=clock(), day=trip.date, today=new Date(+now+8*3600000).toISOString().slice(0,10);
  if(typeof day!=="string"||day<=today||!/^\d{4}-\d{2}-\d{2}$/.test(day))return hold("invalid_trip");
  if(day>validThrough||+now<Date.parse(checkedAt)||+now-Date.parse(checkedAt)>86_400_000)return hold("ground_out_of_date");
  if(route.arrivalFlight&&(trip.flight!==route.arrivalFlight.number||day!==route.arrivalFlight.date))return hold("route_unverified");
  const found=await selectFlightEvidence({flight:trip.flight,airport:trip.airport,arrivalDate:day},{clock,primary:lookup});
  if(found.kind!=="verified")return hold(found.reason);
  const f=found.flight;
  if(f.terminal!==route.terminal||route.arrivalFlight&&
    (f.origin!==route.arrivalFlight.origin||f.operatingFlight!==route.arrivalFlight.number))return hold("route_unverified");
  const [h,m]=f.localTime.split(":").map(Number);
  const estimatedExit=new Date(Date.parse(day)+(h*60+m+90)*60000).toISOString();
  const exit=estimatedExit.slice(0,10), exitClock=estimatedExit.slice(11,16);
  // A daytime rehearsal window is not a claim about operating hours.
  if(route.exitWindow&&(exit!==day||exitClock<route.exitWindow.from||exitClock>=route.exitWindow.before))
    return hold("route_unverified");
  if(exit>validThrough)return hold("ground_out_of_date");
  const checked=checkAutomaticArrival(trip,{flights:[f],hotels:[{
    name:trip.hotel,branchId:profile.id,airport:profile.airport,cnName,cnAddress,cnPrompt,hotelPhone,addressEnglish,source:hotelSource,
  }],routes:[{
    airport:profile.airport,terminal:route.terminal,forDate:exit,mode:route.mode,lastBoarding:route.lastBoarding,pickupId:route.pickupId,
    source:route.source,steps:[...route.steps],
  }]},clock());
  if(checked.status!=="ready")return hold(checked.reason);
  return {state:"evidence_verified",checkoutAllowed:false,
    arrival:{terminal:f.terminal,localTime:f.localTime,checkedAt:f.source.checkedAt},
    hotel:{branchId:checked.hotel.branchId,name:cnName,cnAddress:checked.hotel.cnAddress,desk:"Confirm late check-in with the hotel; your booking and room hold are not verified"},
    transport:{pickupId:checked.route.pickupId,description:route.description,
      ...(route.alternative?{alternative:{...route.alternative}}:{})},
    sources:{hotel:hotelSource.url,transport:route.source.url}};
}
