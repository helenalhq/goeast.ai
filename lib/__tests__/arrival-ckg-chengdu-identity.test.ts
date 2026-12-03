import {expect,it,vi} from "vitest";
import {findPreviewArrivalProfile} from "../arrival-preview-ground-profiles.mjs";
import {checkPreviewOrderEvidence} from "../arrival-preview-order-evidence.mjs";

const tianfu="Joyhub Air Hotel (Chengdu Tianfu International Airport)";
const shuangliu="Joyhub Air Hotel (Chengdu Shuangliu International Airport)";
const ibis="ibis Chongqing Jiangbei Airport Shuanglong Avenue Hotel";

it("does not use the city, a bare name or the wrong airport to pick a Joyhub Air branch",()=>{
  expect(findPreviewArrivalProfile("CTU",shuangliu)?.id).toBe("ctu-joyhub-air");
  expect(findPreviewArrivalProfile("TFU",tianfu)?.id).toBe("tfu-joyhub-air");
  for(const [airport,hotel] of [["CTU",tianfu],["TFU",shuangliu],["CTU","JoyHub Air Hotel"],["TFU","JoyHub Air Hotel"],["TFU","天府空港悦享酒店"]]){
    expect(findPreviewArrivalProfile(airport,hotel)).toBeNull();
  }
});
it("recognizes the exact CKG ibis but never substitutes another location or a generic property name",()=>{
  expect(findPreviewArrivalProfile("CKG",ibis)).toMatchObject({id:"accor-b7l0",cnAddress:"重庆市渝北区双龙大道60号1幢"});
  expect(findPreviewArrivalProfile("CKG","ibis Chongqing Airport")).toBeNull();
  expect(findPreviewArrivalProfile("CKG","全季酒店（重庆中央公园店）")).toBeNull();
});
it.each([["CTU",shuangliu,"CX986"],["TFU",tianfu,"SQ846"]])(
  "does not consume a flight lookup or open checkout before ground evidence for %s",async(airport,hotel,flight)=>{
    const lookup=vi.fn();
    expect(await checkPreviewOrderEvidence({airport,hotel,flight,date:"2026-12-03"},{lookup}))
      .toEqual({state:"hold",reason:"route_unverified",checkoutAllowed:false});
    expect(lookup).not.toHaveBeenCalled();
  });

it("binds the checked CKG daylight route and rejects a different operating flight, terminal or ibis",async()=>{
  const date="2026-12-04", now=()=>new Date("2026-12-03T06:20:00Z");
  const trip={airport:"CKG",hotel:ibis,flight:"SQ818",date,preferences:[]};
  const flight={kind:"date_specific",status:"scheduled",flight:"SQ818",operatingFlight:"SQ818",origin:"SIN",
    airport:"CKG",date,localTime:"13:15",terminal:"T3",
    source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt:now().toISOString(),validThrough:date}};
  const observed=(data:unknown)=>async()=>({kind:"verified",flight:data});
  expect(await checkPreviewOrderEvidence(trip,{clock:now,lookup:observed(flight)})).toMatchObject({
    state:"evidence_verified",checkoutAllowed:false, transport:{pickupId:"ckg-t3a-gtc-l1-taxi",
    description:expect.stringContaining("Exit 6 or 7")},
    hotel:{branchId:"accor-b7l0",cnAddress:"重庆市渝北区双龙大道60号1幢"}});
  for(const bad of [{terminal:"T2"},{origin:"HND"},{operatingFlight:"CA123"},{localTime:"18:00"}]){
    expect(await checkPreviewOrderEvidence(trip,{clock:now,lookup:observed({...flight,...bad})})).toMatchObject({state:"hold",checkoutAllowed:false});
  }
  const noLookup=vi.fn();
  for(const bad of [{hotel:"宜必思重庆江北国际机场酒店"},{hotel:"兰馨大道77号"},{flight:"SQ819"},{date:"2026-12-05"}]){
    expect(await checkPreviewOrderEvidence({...trip,...bad},{clock:now,lookup:noLookup})).toMatchObject({state:"hold",checkoutAllowed:false});
  }
  expect(noLookup).not.toHaveBeenCalled();
});

it("checks a separate exact CTUTA road-transfer rehearsal, without changing the Joyhub route",async()=>{
  const date="2026-12-04", now=()=>new Date("2026-12-03T06:40:00Z");
  const trip={airport:"TFU",hotel:"Holiday Inn Express Chengdu Tianfu Airport Zone",flight:"SQ846",date,preferences:[]};
  const flight={kind:"date_specific",status:"scheduled",flight:"SQ846",operatingFlight:"SQ846",origin:"SIN",
    airport:"TFU",date,localTime:"06:55",terminal:"T1",
    source:{name:"FlightByte",url:"https://flightbyte.dev/docs/flights",checkedAt:now().toISOString(),validThrough:date}};
  const observed=(data:unknown)=>async()=>({kind:"verified",flight:data});
  expect(await checkPreviewOrderEvidence(trip,{clock:now,lookup:observed(flight)})).toMatchObject({
    state:"evidence_verified",checkoutAllowed:false, transport:{pickupId:"tfu-t1-l1-taxi-ctuta",
    description:expect.stringContaining("official taxi")},
    hotel:{branchId:"ihg-ctuta",cnAddress:"四川省成都市简阳市站西大道万汇中心"}});
  for(const bad of [{terminal:"T2"},{origin:"HND"},{operatingFlight:"CA123"},{localTime:"20:00"}]){
    expect(await checkPreviewOrderEvidence(trip,{clock:now,lookup:observed({...flight,...bad})})).toMatchObject({state:"hold",checkoutAllowed:false});
  }
  const noLookup=vi.fn();
  for(const bad of [{airport:"CTU"},{hotel:"天府空港云享酒店"},{hotel:"Holiday Inn Chengdu East"},{flight:"SQ848"},{date:"2026-12-05"}]){
    expect(await checkPreviewOrderEvidence({...trip,...bad},{clock:now,lookup:noLookup})).toMatchObject({state:"hold",checkoutAllowed:false});
  }
  expect(noLookup).not.toHaveBeenCalled();
});
