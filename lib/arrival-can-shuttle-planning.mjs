// Offline planning aid. A published pickup window is not a flight-terminal
// assignment, service reservation, independent fallback, or payment approval.
import {findPreviewArrivalProfile} from "./arrival-preview-ground-profiles.mjs";

const first=12*60+15,last=22*60+30,exitBuffer=90,pickupBuffer=30;
const format=n=>String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0");
const day=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&
  new Date(v).toISOString().slice(0,10)===v;
const hold=reason=>({state:"hold",reason,checkoutAllowed:false});
const reviewedOn="2026-12-02",recheckAfter="2026-12-08";

export function checkCanShuttlePlanning(trip,flight,now=new Date()){
  const property=findPreviewArrivalProfile(trip?.airport,trip?.hotel);
  if(property?.id!=="ihg-guhgh")return hold("hotel_unverified");
  if(!Number.isFinite(+now)||!day(trip.date))return hold("invalid_trip");
  const today=new Date(+now+8*3600000).toISOString().slice(0,10);
  if(today<reviewedOn||trip.date<today||trip.date>recheckAfter)return hold("ground_out_of_date");
  const checked=flight?.source?.checkedAt;
  const age=typeof checked==="string"&&checked.endsWith("Z")?+now-Date.parse(checked):NaN;
  if(flight?.kind!=="date_specific"||flight.airport!=="CAN"||flight.date!==trip.date||flight.flight!==trip.flight||
    !/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(trip.flight??"")||
    flight.terminal!=="T3"||!["estimated","scheduled"].includes(flight.status)||!(age>=0&&age<=900_000)||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(flight.localTime??""))return hold("flight_unverified");
  const [h,m]=flight.localTime.split(":").map(Number);
  const exit=h*60+m+exitBuffer;
  if(exit<first||exit+pickupBuffer>last)return hold("pickup_window_unverified");
  return {state:"planning_only",checkoutAllowed:false,hotelId:property.id,source:property.identitySource,
    address:"广东省广州市花都区迎宾大道189号",gate:"T3 departures Door 63",estimatedExitLocal:format(exit),
    publishedFirst:format(first),publishedLast:format(last),conditions:"Hotel guests only. Confirm departure and availability with hotel concierge. No reservation or alternative verified."};
}
