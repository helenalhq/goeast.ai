import type { Trip } from "./trip-check";

export const sourceReviewedOn = "2026-12-08";
export const airportLinkOverview = "https://english.shanghai.gov.cn/en-Individuals-Transportation-PublicTransport/20260813/7366238930024ac8b22e5adf82217bd8.html";
export const stationOverview = "https://english.shanghai.gov.cn/en-Transportation/20250126/484b92f86eeb49d7b26086d25010d782.html";
export const railway = "https://www.12306.cn/en/faq.html?item=1";
export const lastTrainEvidence = [
  {language:"Airport operator · English",time:"22:00",url:"https://www.shairport.com/ensh/syt/"},
  {language:"Airport operator · Chinese",time:"22:15",url:"https://www.shairport.com/syt/index.html"}
] as const;

export function tripDay(d:string){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(d)) return NaN;
  const n=Date.parse(d+"T00:00:00Z");
  return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===d?n:NaN;
}
export function tripMinutes(t:string){
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? Number(t.slice(0,2))*60+Number(t.slice(3)):NaN;
}

export function connectionEvidence(p:Trip){
  if(p.airport!=="PVG"||p.station!=="Shanghai Hongqiao") return null;
  const a=tripDay(p.arrivalDate), d=tripDay(p.departureDate);
  const gap=(d-a)/60000+tripMinutes(p.onwardTime)-tripMinutes(p.arrivalTime);
  if(!Number.isFinite(gap)||gap<=0) return null;
  const ride=40;
  return {
    plannedGap:gap, baselineRideMinutes:ride, remainingForOtherSteps:gap-ride,
    dateSpecificVerified:false as const, driverCard:"请送我到上海虹桥火车站，不是虹桥机场航站楼。",
  };
}
