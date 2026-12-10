// For this intentionally narrow pilot, a published reservation request policy
// applies to one verified station pair. It is never a scheduled service/seat.
export const railBookingPolicy=Object.freeze({
 url:"https://www.rails.cn/html/news/2/2026/20260930_69393.html",
 openingLeadDays:30,closingLeadDays:17,
 from:"Beijing South",to:"Shanghai Hongqiao",
});
export function isReservationPolicy(leg,source){
 return leg.mode==="Train"&&leg.status==="route_only"&&
   leg.fromStation===railBookingPolicy.from&&leg.toStation===railBookingPolicy.to&&
   source?.kind==="rule"&&source.url===railBookingPolicy.url;
}
export function renderBookingWindow(leg,policy=railBookingPolicy){
 const at=Date.parse(leg.date+"T00:00:00Z");
 if(!leg.reservationSourceId||!Number.isFinite(at))return null;
 const days=(lead)=>new Date(at-lead*86_400_000).toISOString().slice(0,10);
 return "Optional 12306 reservation request: "+days(policy.openingLeadDays)+" to "+days(policy.closingLeadDays)+
   " for eligible services only. This is not a ticket or a confirmed train.";
}
