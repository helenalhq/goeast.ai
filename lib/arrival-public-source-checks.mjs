// Precheck public passenger sources only. This module never marks a flight or a
// paid order as verified. In particular, an airport board's date horizon is not
// availability for a particular flight, and a taxi location is not a live route.
export const publicSources=Object.freeze({
  PVG:Object.freeze({flight:"https://www.shairport.com/flights/",taxi:"https://www.shairport.com/pudong/czc/"}),
  PKX:Object.freeze({flight:"https://wechat.bdia.com.cn/flight",taxi:"https://zdzqgw.beijing.gov.cn/zqfw/bjdxgjjc/bjdxgjjcjb/202410/t20241012_3917955.html"}),
});
const dayMs=86_400_000;
const localDay=(now,delta)=>new Date(+now+8*3_600_000+delta*dayMs).toISOString().slice(0,10);
const isDay=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;

export function checkPublicFlightWindow(airport,arrivalLocalDate,now=new Date(),options={}){
  if(!Object.hasOwn(publicSources,airport))return {status:"unavailable",reason:"unsupported_airport"};
  if(!Number.isFinite(+now)||!isDay(arrivalLocalDate))return {status:"unavailable",reason:"invalid_date"};
  const firstLocalDay=localDay(now,0),lastLocalDay=localDay(now,1);
  const window={firstLocalDay,lastLocalDay};
  if(arrivalLocalDate<firstLocalDay||arrivalLocalDate>lastLocalDay)return {status:"unavailable",reason:"outside_public_flight_window",...window};
  let queryDate=arrivalLocalDate;
  if(airport==="PKX"){
    if(typeof options.international!=="boolean")return {status:"unavailable",reason:"direction_date_context_required",...window};
    if(options.international){
      queryDate=options.departureLocalDate;
      if(!isDay(queryDate))return {status:"unavailable",reason:"departure_date_required",...window};
      if(queryDate<localDay(now,-1)||queryDate>lastLocalDay||Math.abs(Date.parse(arrivalLocalDate)-Date.parse(queryDate))>2*dayMs)
        return {status:"unavailable",reason:"outside_departure_lookup_window",...window};
    }
  }
  return {status:"eligible_for_lookup",airport,arrivalLocalDate,queryDate,...window};
}

function visibleText(html){
  return html.replace(/<!--[\s\S]*?-->/g,"").replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ")
    .replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/\s+/g," ");
}
export function recognizeTaxiLocation(airport,terminal,html){
  if(typeof html!=="string"||html.length>2_000_000)return null;
  const value=visibleText(html);
  if(airport==="PVG"&&(terminal==="T1"||terminal==="T2")){
    // Match the door and the service-hours sentence within this specific terminal's section.
    const part=terminal==="T1"?"1":"2", expected=terminal==="T1"?"12":"26";
    const rows=[...value.matchAll(new RegExp(part+"\\s*号航站楼出租车站点[：:\\s]*出租车上客点位于到达\\s*(\\d+)\\s*号门外([^。.!?]{0,95}[。.]?[^。.!?]{0,95})","g"))];
    if(!rows.length||rows.some(row=>row[1]!==expected))return null;
    return {airport,terminal,location:"Arrivals Door "+expected,
      listedHours:rows.every(row=>/出租车站点提供\s*24\s*小时服务/.test(row[2]))?"24h":null,
      source:publicSources.PVG.taxi};
  }
  if(airport==="PKX"&&terminal==="Main terminal"&&/航站楼一层车道边乘坐出租车.{0,65}北京方向候车区/.test(value))
    return {airport,terminal,location:"Terminal level 1 curbside, Beijing-bound queue",listedHours:null,source:publicSources.PKX.taxi};
  return null;
}
