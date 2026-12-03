import { describe, expect, it } from "vitest";
import { createArrivalQuoteDraft, readArrivalQuoteDraft, claimArrivalQuoteDraft } from "../arrival-quote-envelope.mjs";

const now=new Date("2026-12-03T07:00:00Z");
const quoteId="00000000-0000-4000-8000-000000000001";
const buyerId="00000000-0000-4000-8000-000000000002";
const offer={id:"arrival-auto-v1",amount:1290,currency:"USD"};
const key=Buffer.alloc(32, 191);
const trip={airport:"CAN",date:"2026-12-05",flight:"SQ850",hotel:"Crowne Plaza Guangzhou Huadu",preferences:["no_mobile_data"],termsAccepted:true};
const eligibility={now:new Date(now),capacity:"available",
  flight:{kind:"date_specific",airport:"CAN",terminal:"T2",date:trip.date,flight:trip.flight,operatingFlight:trip.flight,origin:"SIN",localTime:"12:10",status:"scheduled",
    source:{name:"Test flight source",url:"https://example.test/flight",checkedAt:"2026-12-03T06:50:00.000Z"}},
  registry:{version:"ground-1",entries:[{airport:"CAN",terminal:"T2",branch:"ihg-guhgh",aliases:[trip.hotel],cnAddress:"广东省广州市花都区迎宾大道189号",
    routeId:"can-t2-gtc",exitFrom:"12:30",exitBefore:"21:30",reviewedAt:"2026-12-03T06:55:00Z",validFrom:"2026-12-04",validUntil:"2026-12-05",
    expiresAt:"2026-12-06T03:00:00Z",hotelUrl:"https://example.test/hotel",evidenceUrl:"https://example.test/ground"}]}};
const setup={buyerId,quoteId,offer,key,now,trip,eligibility,environment:"preview"};
const read=(result:ReturnType<typeof createArrivalQuoteDraft>,patch={})=>readArrivalQuoteDraft({...setup,registryVersion:"ground-1",token:result?.token,...patch});
describe("no-payment quote handoff",()=>{
  it("derives actual terminal and route from serverside evidence, and expires no later than the evidence",()=>{
    const draft=createArrivalQuoteDraft(setup);
    expect(draft?.preview).toMatchObject({quoteId,expiresAt:"2026-12-03T07:05:00.000Z",checkoutAllowed:false,
      evidence:{terminal:"T2",routeId:"can-t2-gtc",branch:"ihg-guhgh"}});
    expect(read(draft)?.evidence.cnAddress).toContain("迎宾大道189号");
  });
  it("never issues a quote from a generic branch, nonexistent terminal route, or customer-provided evidence",()=>{
    expect(createArrivalQuoteDraft({...setup,trip:{...trip,hotel:"Crowne Plaza"}})).toBeNull();
    expect(createArrivalQuoteDraft({...setup,eligibility:{...eligibility,flight:{...eligibility.flight,terminal:"T3"}}})).toBeNull();
    expect(createArrivalQuoteDraft({...setup,trip:{...trip,evidence:{state:"eligible"}}})).toBeNull();
  });
  it.each([
    {now:new Date("2026-12-03T07:05:00Z")},{environment:"live"},{buyerId:quoteId},{quoteId:buyerId},
    {offer:{...offer,amount:1300}},{offer:{...offer,id:"another-offer"}},
    {trip:{...trip,flight:"SQ851"}},{trip:{...trip,date:"2026-12-04"}},{trip:{...trip,airport:"PVG"}},
    {trip:{...trip,hotel:"Another branch"}},{trip:{...trip,preferences:[]}},{registryVersion:"ground-2"},{key:Buffer.alloc(32, 23)},
  ])("rejects changed context %j",patch=>expect(read(createArrivalQuoteDraft(setup),patch)).toBeNull());
  it("rejects malformed or edited tokens and a missing signing secret",()=>{
    const result=createArrivalQuoteDraft(setup)!;
    expect(read(result,{token:"1."+result.token})).toBeNull();
    expect(read(result,{token:result.token.replace(/.$/,c=>c==="A"?"B":"A")})).toBeNull();
    expect(createArrivalQuoteDraft({...setup,key:undefined})).toBeNull();
  });
  it("claims the quote only once, including concurrent retries, using a single atomic claim",async()=>{
    const cons=new Set<string>();
    const claim=async (record:{quoteId:string})=>{
      if(cons.has(record.quoteId))return false;
      cons.add(record.quoteId);
      return true;
    };
    const result=createArrivalQuoteDraft(setup)!;
    const attempt={...setup,registryVersion:"ground-1",token:result.token,claim};
    const outcomes=await Promise.all([claimArrivalQuoteDraft(attempt),claimArrivalQuoteDraft(attempt)]);
    expect(outcomes.filter(Boolean)).toHaveLength(1);
    expect(outcomes.find(Boolean)).toMatchObject({quoteId,checkoutAllowed:false,evidence:{terminal:"T2",routeId:"can-t2-gtc"}});
    expect(await claimArrivalQuoteDraft({...attempt,claim:async()=>{throw Error("store unavailable");}})).toBeNull();
  });
});
