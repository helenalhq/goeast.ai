import {expect,it} from "vitest";
import {buildBoundPreviewReport} from "../arrival-bound-report-content.mjs";
import {previewArrivalProfiles} from "../arrival-preview-ground-profiles.mjs";

const cities=[["PVG","T2","Shanghai Pudong"],["PEK","T3","Beijing Capital"],["CAN","T3","Guangzhou Baiyun"],["CKG","T3","Chongqing Jiangbei"],["TFU","T1","Chengdu Tianfu"]];
const fixture=(airport:string,terminal:string,label:string)=>{
  const id=airport.toLowerCase()+"-example";
  const profile={id,airport,cnName:"测试酒店",cnAddress:"机场测试路1号",hotelPhone:"+86 10 0000 0000",
    hotelSource:{url:"https://example.test/"+airport+"/hotel"},
    report:{hotelName:label+" Sample Hotel",font:"qa-fixture"},
    route:{terminal,pickupId:id+"-pickup",source:{url:"https://example.test/"+airport+"/transport"},steps:[
      label+" sign from arrivals","Check the exact test pickup", "Show the exact test hotel address"]}};
  return {profile,facts:{flight:"ZZ0001",airport,date:"2026-12-04",localTime:"12:30",terminal,checkedAt:"2026-12-02T12:00:00Z",
    hotelBranchId:id,cnName:profile.cnName,cnAddress:profile.cnAddress,pickupId:profile.route.pickupId,
    hotelSource:profile.hotelSource.url,transportSource:profile.route.source.url,flightSource:"https://flightbyte.dev/docs/flights",preferences:[]}};
};
it.each(cities)("builds %s copy from this order's exact destination, never Shanghai defaults",(airport,terminal,label)=>{
  const {profile,facts}=fixture(airport,terminal,label);
  const report=buildBoundPreviewReport(facts,profile)!;
  expect(report.arrival).toContain(label+" ("+airport+") "+terminal);
  expect(report.hotelName).toBe(label+" Sample Hotel");
  expect(report.steps).toEqual(profile.route.steps);
  expect(report.hotelNote).not.toMatch(/desk hours checked|room confirmed/i);
  expect(report.hotelPhone).toBe(profile.hotelPhone);
  expect(report.sources).toEqual([facts.transportSource,facts.hotelSource]);
  if(airport!=="PVG")expect(JSON.stringify(report)).not.toMatch(/Shanghai|Door 26/);
});
it("blocks wrong terminal, source, pickup, property, or identity-only records",()=>{
  const {profile,facts}=fixture("CAN","T3","Guangzhou Baiyun");
  for(const swap of [{terminal:"T2"},{transportSource:"https://example.test/pvg/"},{cnAddress:"错误地址"},{pickupId:"pvg-t2-door-26"},{hotelBranchId:"wrong"}]){
    expect(buildBoundPreviewReport({...facts,...swap},profile)).toBeNull();
  }
  expect(buildBoundPreviewReport(facts,{...profile,route:null})).toBeNull();
  expect(buildBoundPreviewReport(facts,{...profile,report:null})).toBeNull();
});
it("keeps current physical report coverage restricted to reviewed profiles",()=>{
  const pg=previewArrivalProfiles["marriott-shatr"];
  expect(pg.report).toMatchObject({hotelName:"Courtyard Shanghai International Tourism and Resorts Zone",font:"noto-shatr"});
  for(const [id,row] of Object.entries(previewArrivalProfiles)){
    if(![pg.id,"hilton-bjscahi","ihg-guhgh","accor-b7l0","ihg-ctuta"].includes(id))expect("report" in row).toBe(false);
  }
});

it("does not seal a Beijing route beyond its reviewed date or daytime exit window",()=>{
  const p=previewArrivalProfiles["hilton-bjscahi"];
  const f={airport:"PEK",terminal:"T3",hotelBranchId:p.id,cnName:p.cnName,cnAddress:p.cnAddress,pickupId:p.route.pickupId,
    hotelSource:p.hotelSource.url,transportSource:p.route.source.url,checkedAt:"2026-12-02T13:53:00Z",date:"2026-12-04",localTime:"12:15"};
  expect(buildBoundPreviewReport(f,p)).not.toBeNull();
  for(const change of [{localTime:"07:29"},{localTime:"16:30"},{date:"2026-12-05"},{checkedAt:"2026-12-03T13:51:00Z"}])
    expect(buildBoundPreviewReport({...f,...change},p)).toBeNull();
});
