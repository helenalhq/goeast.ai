import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { evaluateArrivalEligibility } from "../arrival-live-eligibility.mjs";
import { arrivalPreviewGroundRegistry } from "../arrival-live-eligibility-preview.mjs";
import { buildVerifiedArrivalReport } from "../arrival-verified-report.mjs";
import { renderNoPayQuotedReport } from "../arrival-vercel-renderer.mjs";

const quoteId="00000000-0000-4000-8000-000000000005";
const now=new Date("2026-12-03T07:38:00Z"),date="2026-12-05";
const records=[
  ["PVG","T2","NH919","Courtyard by Marriott Shanghai International Tourism and Resorts Zone","12:20","pvg-t2-signed-official-taxi"],
  ["PEK","T3","JL21","Hilton Beijing Capital Airport","12:00","pek-t3-b1-taxi"],
  ["CAN","T2","SQ850","Crowne Plaza Guangzhou Huadu","12:10","can-t2-signed-gtc-taxi"],
  ["CKG","T3","SQ818","ibis Chongqing Jiangbei Airport Shuanglong Avenue Hotel","13:15","ckg-t3a-gtc-l1-taxi"],
  ["TFU","T1","TG618","Holiday Inn Express Chengdu Tianfu Airport Zone","14:00","tfu-t1-l1-taxi-ctuta"]
] as const;
const registry=arrivalPreviewGroundRegistry;
const eligible=(i:number)=>{
  const [airport,terminal,flight,hotel,localTime]=records[i];
  const match=evaluateArrivalEligibility({trip:{airport,date,hotel,flight},
    flight:{kind:"date_specific",status:"scheduled",airport,terminal,date,flight,operatingFlight:flight,origin:"SIN",localTime,
      source:{name:"Test flight",url:"https://example.test/source",checkedAt:now.toISOString()}},registry,capacity:"available",now});
  if(match.state!=="eligible")throw Error("bad test fixture "+JSON.stringify(match));
  return match.snapshot;
};
describe("from quoted evidence to report, no real payment",()=>{
  it.each(records.map((r,i)=>[r[0],i] as const))("keeps the %s time, exact terminal and correct route", (airport,i)=>{
    const evidence=eligible(i);
    const x=buildVerifiedArrivalReport(evidence,registry);
    expect(x).toMatchObject({routeId:records[i][5],cnAddress:evidence.cnAddress,
      arrival:expect.stringContaining(airport+") "+records[i][1])});
    expect(x?.steps).toHaveLength(i>=3?4:3);
    if(airport==="CAN") expect(x?.steps.join(" ")).not.toMatch(/T3|Door 75|Door 63/);
  });
  it("rejects a terminal, route, branch, address, exit window, or edition change",()=>{
    const v=eligible(2);
    for(const patch of [{terminal:"T3"},{routeId:"can-t3-intl-door-75-short-taxi"},{branch:"hilton-canyphi"},
      {cnAddress:"上海市测试路1号"},{expectedExitLocal:date+"T21:30"},{registryVersion:"new-version"}]){
      expect(buildVerifiedArrivalReport({...v,...patch},registry)).toBeNull();
    }
    expect(buildVerifiedArrivalReport(v,{...registry,entries:[...registry.entries,...registry.entries.filter(x=>x.routeId===v.routeId)]})).toBeNull();
  });
  it("renders a PDF and PNG from the confirmed exact T2 route with no payment",async()=>{
    const evidence=eligible(2), confirmation={quoteId,evidence,expiresAt:evidence.expiresAt,checkoutAllowed:false};
    const artifacts=await renderNoPayQuotedReport(confirmation,{registry,confirmedAt:now});
    expect((await PDFDocument.load(artifacts.pdf.data)).getPageCount()).toBe(1);
    expect(artifacts.png.data.readUInt32BE(16)).toBe(1100);
    await expect(renderNoPayQuotedReport(confirmation,{registry,confirmedAt:new Date(confirmation.expiresAt)})).rejects.toThrow();
  });
});
