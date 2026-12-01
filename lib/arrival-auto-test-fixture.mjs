// Synthetic settlements only. Keep in sync with the Preview-only SQL matcher.
export const QA_HOTEL="GOEAST INTERNAL QA - NOT A CUSTOMER";
export function isDaxingTestTrip(trip){
  return trip?.airport==="PKX"&&trip.flight==="ZZ0004"&&trip.hotel===QA_HOTEL;
}
export function isSyntheticArrivalTestTrip(trip,terminal){
  return (isDaxingTestTrip(trip)&&terminal==="Main terminal")||
    (trip?.airport==="PVG"&&trip.flight==="ZZ0001"&&trip.hotel===QA_HOTEL&&["T1","T2"].includes(terminal));
}
