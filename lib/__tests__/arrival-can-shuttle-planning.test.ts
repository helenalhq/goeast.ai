import {expect,it,vi} from "vitest";
import {checkCanShuttlePlanning} from "../arrival-can-shuttle-planning.mjs";
import {checkPreviewOrderEvidence} from "../arrival-preview-order-evidence.mjs";

const now=new Date("2026-12-02T03:45:00Z");
const trip={airport:"CAN",hotel:"Crowne Plaza Guangzhou Huadu",flight:"NH923",date:"2026-12-02"};
const observed={airport:"CAN",flight:"NH923",date:trip.date,terminal:"T3",localTime:"13:41",
  kind:"date_specific",status:"estimated",source:{checkedAt:"2026-12-02T03:44:00Z"}};

it("labels the observed airline-time example planning only; never activates payment",()=>{
  expect(checkCanShuttlePlanning(trip,observed,now)).toMatchObject({
    state:"planning_only",checkoutAllowed:false,hotelId:"ihg-guhgh",gate:"T3 departures Door 63",
    publishedFirst:"12:15",publishedLast:"22:30",estimatedExitLocal:"15:11",
    address:"广东省广州市花都区迎宾大道189号"});
});
it.each(["10:44","20:31","23:20"])("does not use the published schedule for an exit outside an adequately buffered window: %s",localTime=>{
  expect(checkCanShuttlePlanning(trip,{...observed,localTime},now)).toEqual({state:"hold",reason:"pickup_window_unverified",checkoutAllowed:false});
});
it("allows a 30 minute planning buffer before close, not a bus reservation",()=>{
  expect(checkCanShuttlePlanning(trip,{...observed,localTime:"20:30"},now)).toMatchObject({state:"planning_only",checkoutAllowed:false});
});
it("never infers an arrival terminal, exact hotel or current operations from a departure or schedule",()=>{
  for(const flight of [{...observed,terminal:"",departureTerminal:"T3"},{...observed,terminal:"T2"},
    {...observed,kind:"seasonal"},{...observed,date:"2026-12-01"},{...observed,status:"cancelled"},
    {...observed,source:{checkedAt:"2026-12-02T03:00:00Z"}}]){
    expect(checkCanShuttlePlanning(trip,flight,now)).toMatchObject({state:"hold",checkoutAllowed:false});
  }
  expect(checkCanShuttlePlanning({...trip,hotel:"Crowne Plaza"},observed,now)).toMatchObject({state:"hold",reason:"hotel_unverified"});
  expect(checkCanShuttlePlanning(trip,observed,new Date("2026-12-05T03:45:00Z"))).toMatchObject({state:"hold"});
});
it("does not retroactively verify an old planning example with newly reviewed ground evidence",async()=>{
  const lookup=vi.fn();
  expect(await checkPreviewOrderEvidence({...trip,date:"2026-12-04"},{lookup,clock:()=>now})).toEqual(
    {state:"hold",reason:"ground_out_of_date",checkoutAllowed:false});
  expect(lookup).not.toHaveBeenCalled();
});

it("builds an independent daytime public-route candidate to the same exact booking",()=>{
  expect(checkCanShuttlePlanning(trip,observed,now)).toHaveProperty("alternative",expect.objectContaining({
    state:"candidate_only",serviceDateConfirmed:false,
    boarding:"CAN T3 East Bus Terminal, Level 1 transport centre",
    bus:"Airport Line 2 branch to Gaozeng (free)",
    metro:"Line 9 toward Fei’eling, one stop to Qingtang, Exit D",
    destination:"Crowne Plaza Guangzhou Huadu, 189 Yingbin Avenue",
    publishedBusWindowLocal:{first:"06:35",last:"22:40"},
  }));
});
it("never offers the daytime alternate as verified late-night coverage",()=>{
  const result=checkCanShuttlePlanning(trip,{...observed,localTime:"20:30"},now);
  expect(result).toMatchObject({state:"planning_only",checkoutAllowed:false});
  expect(result).not.toHaveProperty("alternative");
});
