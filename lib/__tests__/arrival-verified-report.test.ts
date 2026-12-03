import {expect,it} from "vitest";
import {buildVerifiedArrivalReport} from "../arrival-verified-report.mjs";

const entry={airport:"CAN",terminal:"T2",branch:"example-hotel",routeId:"can-t2-example",
  cnAddress:"测试地址一号",hotelUrl:"https://example.test/hotel",evidenceUrl:"https://example.test/t2",
  validFrom:"2026-12-04",validUntil:"2026-12-05",reviewedAt:"2026-12-03T07:00:00Z",expiresAt:"2026-12-06T00:00:00Z",
  exitFrom:"08:00",exitBefore:"18:00",report:{font:"example",hotelName:"Example hotel",hotelPhone:"+86 20 0000 0000",
    cnName:"测试酒店",steps:["Follow taxi signs from T2","Check the official pickup","Show the Chinese address"]}};
const evidence={airport:entry.airport,terminal:entry.terminal,branch:entry.branch,routeId:entry.routeId,
  cnAddress:entry.cnAddress,hotelSource:entry.hotelUrl,transportSource:entry.evidenceUrl,registryVersion:"edition-1",
  flight:"SQ850",date:"2026-12-05",localTime:"12:10",expectedExitLocal:"2026-12-05T13:40",
  flightSource:"https://example.test/flight",flightCheckedAt:"2026-12-03T07:10:00Z",expiresAt:"2026-12-03T07:15:00Z"};
const registry={version:"edition-1",entries:[entry]};
it("joins the exact terminal, hotel and checked route without payment or provider configuration",()=>{
  expect(buildVerifiedArrivalReport(evidence,registry)).toMatchObject({cnAddress:entry.cnAddress,steps:entry.report.steps});
});
it("rejects ambiguous, substituted or expired routes",()=>{
  for(const patch of [{terminal:"T3"},{routeId:"can-t3-other"},{expectedExitLocal:"2026-12-05T18:00"},{transportSource:"https://example.test/t3"}]){
    expect(buildVerifiedArrivalReport({...evidence,...patch},registry)).toBeNull();
  }
  expect(buildVerifiedArrivalReport(evidence,{...registry,entries:[entry,entry]})).toBeNull();
  expect(buildVerifiedArrivalReport(evidence,{...registry,entries:[{...entry,validUntil:"2026-12-04"}]})).toBeNull();
});
