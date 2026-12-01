import {allowAutomaticPreview,ARRIVAL_AUTO_PREVIEW_ORIGIN} from "./arrival-auto-preview-http.mjs";
import {selectFlightEvidence} from "./arrival-provider-policy.mjs";
import {checkAutomaticArrival} from "./arrival-automation.mjs";

// Reviewed for a short Preview rehearsal, not a permanent directory, booking
// confirmation or guarantee of availability. Expiry is never extended at runtime.
const checkedAt="2026-12-01T12:39:00Z", validThrough="2026-12-02";
const hotelSource={name:"Marriott China",url:"https://www.marriott.com.cn/hotels/shatr-courtyard-shanghai-international-tourism-and-resorts-zone/overview/",checkedAt,validThrough};
const taxiSource={name:"Shanghai Airport Group (Chinese)",url:"https://www.shairport.com/pudong/czc/index.html",checkedAt,validThrough};
const hotelNames=new Set(["上海国际旅游度假区万怡酒店","courtyard by marriott shanghai international tourism and resorts zone"]);
const cnName="上海国际旅游度假区万怡酒店";
const normalize=v=>typeof v==="string"?v.normalize("NFKC").trim().replace(/\s+/g," ").toLowerCase():"";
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
  if(trip?.airport!=="PVG")return hold("airport_unverified");
  if(!hotelNames.has(normalize(trip.hotel)))return hold("hotel_unverified");
  const now=clock(), day=trip.date, today=new Date(+now+8*3600000).toISOString().slice(0,10);
  if(typeof day!=="string"||day<=today||!/^\d{4}-\d{2}-\d{2}$/.test(day))return hold("invalid_trip");
  if(day>validThrough||+now<Date.parse(checkedAt)||+now-Date.parse(checkedAt)>86_400_000)return hold("ground_out_of_date");
  const found=await selectFlightEvidence({flight:trip.flight,airport:trip.airport,arrivalDate:day},{clock,primary:lookup});
  if(found.kind!=="verified")return hold(found.reason);
  const f=found.flight;
  if(f.terminal!=="T2")return hold("route_unverified");
  const [h,m]=f.localTime.split(":").map(Number);
  const exit=new Date(Date.parse(day)+(h*60+m+90)*60000).toISOString().slice(0,10);
  if(exit>validThrough)return hold("ground_out_of_date");
  const checked=checkAutomaticArrival(trip,{flights:[f],hotels:[{
    name:trip.hotel,branchId:"marriott-shatr",airport:"PVG",cnName,
    addressEnglish:"No. 17, Lane 3999, Xiupu Road, Pudong, Shanghai 201315",
    cnAddress:"上海市浦东新区秀浦路3999弄17号",cnPrompt:"请送我到上海国际旅游度假区万怡酒店",hotelPhone:"+86 21 5150 9988",
    source:hotelSource,
  }],routes:[{
    airport:"PVG",terminal:"T2",forDate:exit,mode:"taxi",lastBoarding:null,pickupId:"pvg-t2-door-26",source:taxiSource,
    steps:["After customs, follow official Taxi / 出租车 signs to the ground-level arrivals area.",
      "Join the official taxi queue outside arrivals Door 26; follow any temporary signage or ask airport staff.",
      "Show the exact hotel address to the driver. Confirm late check-in and your booking date directly with the hotel."],
  }]},clock());
  if(checked.status!=="ready")return hold(checked.reason);
  return {state:"evidence_verified",checkoutAllowed:false,
    arrival:{terminal:f.terminal,localTime:f.localTime,checkedAt:f.source.checkedAt},
    hotel:{branchId:checked.hotel.branchId,name:cnName,cnAddress:checked.hotel.cnAddress,desk:"24-hour front desk; your booking and room hold are not verified"},
    transport:{pickupId:checked.route.pickupId,description:"Official 24-hour taxi queue outside PVG T2 arrivals Door 26; service subject to local controls"},
    sources:{hotel:hotelSource.url,transport:taxiSource.url}};
}
