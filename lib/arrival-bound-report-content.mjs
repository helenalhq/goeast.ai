// Shared by the settlement gate and renderer. This is not a route, hotel or
// payment data source; it only joins exact sealed values to reviewed content.
import airports from "./arrival-airports.json" with {type:"json"};

export function buildBoundPreviewReport(facts, profile){
  if(!facts||!profile?.report?.font||!profile.report.hotelName||!profile.hotelSource||!profile.route||
     facts.airport!==profile.airport||facts.terminal!==profile.route.terminal||facts.hotelBranchId!==profile.id||
     facts.cnName!==profile.cnName||facts.cnAddress!==profile.cnAddress||facts.pickupId!==profile.route.pickupId||
     facts.hotelSource!==profile.hotelSource.url||facts.transportSource!==profile.route.source?.url||
     !Object.hasOwn(airports,facts.airport)||!airports[facts.airport].terminals.includes(facts.terminal)||
     !Array.isArray(profile.route.steps)||profile.route.steps.length<3||profile.route.steps.length>5)return null;

  if(profile.route.arrivalFlight&&(facts.flight!==profile.route.arrivalFlight.number||facts.date!==profile.route.arrivalFlight.date))return null;

  // Preserve the narrow daytime proof when consuming an order snapshot, not only at precheck.
  if(profile.route.exitWindow){
    if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(facts.localTime??""))return null;
    const [hour,minute]=facts.localTime.split(":").map(Number);
    const exitMinute=hour*60+minute+90;
    const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
    const ground=Date.parse(profile.route.source.checkedAt);
    const lookup=Date.parse(facts.checkedAt);
    if(exitMinute<minutes(profile.route.exitWindow.from)||exitMinute>=minutes(profile.route.exitWindow.before)||
       !Number.isFinite(lookup)||lookup<ground||lookup>ground+86_400_000||
       facts.date<=new Date(lookup+8*3600000).toISOString().slice(0,10)||facts.date>profile.route.source.validThrough)return null;
  }
  return {font:profile.report.font,arrival:`${facts.flight} - ${facts.date} ${facts.localTime} China time - ${airports[facts.airport].name} (${facts.airport}) ${facts.terminal}`,
    hotelName:profile.report.hotelName,cnName:facts.cnName,cnAddress:facts.cnAddress,hotelPhone:profile.hotelPhone,
    hotelNote:"Hotel address checked; booking, desk hours and room hold not verified.",
    steps:[...profile.route.steps],sources:[facts.transportSource,facts.hotelSource]};
}
