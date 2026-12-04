import {it,expect,vi} from "vitest";
import {issueLiveArrivalQuote} from "../arrival-live-quote-issuer.mjs";
const at=new Date("2030-07-31T03:00:00Z"),date="2030-08-01",buyer="10000000-0000-4000-8000-000000000001",attempt="10000000-0000-4000-8000-000000000002";
const request={airport:"CAN",date,flight:"SQ850",hotel:"Exact hotel",termsAccepted:true,preferences:[]};
const route={airport:"CAN",terminal:"T2",branch:"hotel-123",routeId:"verified-t2",
  aliases:["Exact hotel"],cnAddress:"测试地址一号",hotelUrl:"https://example.test/hotel",evidenceUrl:"https://example.test/route",
  validFrom:date,validUntil:date,reviewedAt:"2030-07-31T00:00:00Z",expiresAt:"2030-08-02T00:00:00Z",exitFrom:"09:00",exitBefore:"18:00",
  report:{font:"noto-guhgh",cnName:"测试酒店",hotelName:"Exact hotel",hotelPhone:"+86 20 00000000",
    steps:["Follow signs for taxis in T2","Confirm the official pickup queue","Show the driver your address card"]}};
const registry={version:"reviewed-1",entries:[route]};
const flight={kind:"date_specific",date,airport:"CAN",terminal:"T2",flight:"SQ850",origin:"SIN",operatingFlight:"SQ850",localTime:"12:10",status:"scheduled",
  source:{name:"Dated fixture",url:"https://example.test/flight",checkedAt:at.toISOString()}};
const context=()=>({owner:buyer,attempt,registry,now:()=>at,lookup:vi.fn(async()=>flight),reserve:vi.fn(async()=>true),
  save:vi.fn(async()=>({id:attempt,state:"quoted"}))});
it("persists the exact independently verified trip and seals source/registry before a quote is visible",async()=>{
  const ctx=context();
  expect(await issueLiveArrivalQuote(request,ctx)).toMatchObject({state:"quoted",id:attempt,checkoutAllowed:false});
  expect(ctx.save).toHaveBeenCalledWith(expect.objectContaining({owner:buyer,attempt,
    verified:expect.objectContaining({terminal:"T2",automaticDelivery:expect.objectContaining({evidenceDigest:expect.stringMatching(/^[0-9a-f]{64}$/)})})}));
});
it("rejects unverified, stale, mismatched or wrong-property inputs without saving a payable order",async()=>{
  for(const [input,patch,looked] of [[{...request,hotel:"Other property"},{},false],[{...request,evidence:flight},{},false],
    [request,{terminal:"T3"},true],[request,{status:"cancelled"},true],[request,{source:{...flight.source,checkedAt:"2030-07-31T01:00:00Z"}},true]] as const){
    const ctx=context();ctx.lookup.mockResolvedValue({...flight,...patch});
    expect(await issueLiveArrivalQuote(input,ctx)).toMatchObject({state:"hold",checkoutAllowed:false});
    expect(ctx.lookup.mock.calls.length>0).toBe(looked);
    expect(ctx.save).not.toHaveBeenCalled();
  }
  const ctx=context();
  ctx.reserve.mockResolvedValue(false);
  expect(await issueLiveArrivalQuote(request,ctx)).toMatchObject({state:"hold",checkoutAllowed:false});
  expect(ctx.lookup).not.toHaveBeenCalled();
});

it("allows eight minutes to pay on fresh evidence and still reserves two minutes for delivery",async()=>{
  const ctx=context();
  expect((await issueLiveArrivalQuote(request,ctx)).state).toBe("quoted");
  expect(ctx.save).toHaveBeenCalledWith(expect.objectContaining({
    quoteExpires:new Date(+at+8*60_000).toISOString(),dueAt:new Date(+at+10*60_000).toISOString()
  }));
});
it("shortens checkout for older flight evidence, and stops quoting below three minutes",async()=>{
  const older=context();
  older.lookup.mockResolvedValue({...flight,source:{...flight.source,checkedAt:new Date(+at-8*60_000).toISOString()}});
  expect((await issueLiveArrivalQuote(request,older)).state).toBe("quoted");
  expect(older.save).toHaveBeenCalledWith(expect.objectContaining({
    quoteExpires:new Date(+at+5*60_000).toISOString(),dueAt:new Date(+at+7*60_000).toISOString()
  }));
  const minimum=context();
  minimum.lookup.mockResolvedValue({...flight,source:{...flight.source,checkedAt:new Date(+at-10*60_000).toISOString()}});
  expect((await issueLiveArrivalQuote(request,minimum)).state).toBe("quoted");
  expect(minimum.save).toHaveBeenCalledWith(expect.objectContaining({quoteExpires:new Date(+at+3*60_000).toISOString()}));
  const tooShort=context();
  tooShort.lookup.mockResolvedValue({...flight,source:{...flight.source,checkedAt:new Date(+at-10*60_000-1).toISOString()}});
  expect(await issueLiveArrivalQuote(request,tooShort)).toMatchObject({state:"hold",reason:"flight_stale",checkoutAllowed:false});
  expect(tooShort.save).not.toHaveBeenCalled();
});
