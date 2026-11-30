import {expect,it} from "vitest";
import {checkPublicFlightWindow,recognizeTaxiLocation} from "../arrival-public-source-checks.mjs";

const nearMidnight=new Date("2026-11-30T16:05:00.000Z"); // Dec 1 in China
it("stops new airport lookups outside the public board's local date window",()=>{
  expect(checkPublicFlightWindow("PVG","2026-12-04",nearMidnight)).toMatchObject({status:"unavailable",reason:"outside_public_flight_window",lastLocalDay:"2026-12-02"});
  expect(checkPublicFlightWindow("PVG","2026-12-02",nearMidnight)).toMatchObject({status:"eligible_for_lookup",lastLocalDay:"2026-12-02"});
  expect(checkPublicFlightWindow("PKX","2026-11-30",nearMidnight)).toMatchObject({status:"unavailable"});
  expect(checkPublicFlightWindow("PKX","2026-02-30",nearMidnight)).toMatchObject({status:"unavailable"});
});
it("requires a known departure-city date for a Daxing international flight lookup",()=>{
  expect(checkPublicFlightWindow("PKX","2026-12-02",nearMidnight,{international:true})).toMatchObject({reason:"departure_date_required"});
  expect(checkPublicFlightWindow("PKX","2026-12-02",nearMidnight,{international:true,departureLocalDate:"2026-11-30"})).toMatchObject({status:"eligible_for_lookup",queryDate:"2026-11-30",arrivalLocalDate:"2026-12-02"});
});
it("recognizes a named terminal and its hours, without trusting the older Door 25 copy",()=>{
  const sections="<p>1号航站楼出租车站点: 出租车上客点位于到达12号门外。出租车站点提供24小时服务。</p><p>2号航站楼出租车站点: 出租车上客点位于到达26号门外。出租车站点提供24小时服务。</p>";
  expect(recognizeTaxiLocation("PVG","T2",sections)).toMatchObject({location:"Arrivals Door 26",listedHours:"24h"});
  expect(recognizeTaxiLocation("PVG","T2",sections.replace("26号","25号"))).toBeNull();
  expect(recognizeTaxiLocation("PVG","T2",sections.replace("到达26号门外。出租车站点提供24小时服务","到达26号门外。"))).toMatchObject({listedHours:null});
});
it("does not convert the Beijing location-only page into overnight operating evidence",()=>{
  expect(recognizeTaxiLocation("PKX","Main terminal","航站楼一层车道边乘坐出租车，西侧和东侧区域为北京方向候车区，中间为河北方向候车区。")).toMatchObject({location:"Terminal level 1 curbside, Beijing-bound queue",listedHours:null});
  expect(recognizeTaxiLocation("PKX","Main terminal","<div id=app></div>")).toBeNull();
});
