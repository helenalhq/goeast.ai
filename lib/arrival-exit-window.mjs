// All supported airports use China Standard Time; parse the local calendar
// date in UTC only as a timezone-independent arithmetic representation.
export const DAY_MS=86_400_000, CHINA_OFFSET_MS=8*3_600_000;
export const localDayMs=s=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&
  Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?Date.parse(s):NaN;
export const clockMinute=s=>typeof s==="string"&&/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(s)?
  60*Number(s.slice(0,2))+Number(s.slice(3)):NaN;

export function arrivalExit(date,localTime){
  const localMs=localDayMs(date)+(clockMinute(localTime)+90)*60_000;
  if(!Number.isFinite(localMs))return null;
  const dayMs=Math.floor(localMs/DAY_MS)*DAY_MS;
  return {dayMs,minute:(localMs-dayMs)/60_000,utcMs:localMs-CHINA_OFFSET_MS,
    localStamp:new Date(localMs).toISOString().slice(0,16)};
}

// Windows are half-open and never implicitly wrap into the next day.
export function routeCoversExitTime(route,exit){
  const end=route.exitBefore==="24:00"?1440:clockMinute(route.exitBefore);
  return clockMinute(route.exitFrom)<=exit.minute&&exit.minute<end;
}
export function routeCoversExitDate(route,exit){
  return localDayMs(route.validFrom)<=exit.dayMs&&exit.dayMs<=localDayMs(route.validUntil);
}
