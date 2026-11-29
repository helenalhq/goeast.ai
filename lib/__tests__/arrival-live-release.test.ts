import { expect,it } from "vitest";
import { arrivalIntakeOpen, arrivalNoticeSettings, cleanArrivalReturn } from "../arrival-live-release";

it("never opens live intake without a separate explicit gate and live sender",()=>{
  const url="https://www.goeast.ai";
  const settings={ARRIVAL_ORDERS_LIVE_INTAKE:"yes",ARRIVAL_ORDERS_LIVE_NOTICES:"enabled",
    ARRIVAL_ORDERS_LIVE_RESEND_KEY:"re_fixture",ARRIVAL_ORDERS_LIVE_NOTICE_TO:"staff@example.com"};
  expect(arrivalIntakeOpen("live",url,{})).toBe(false);
  expect(arrivalIntakeOpen("live",url,{...settings,ARRIVAL_ORDERS_LIVE_RESEND_KEY:"",RESEND_API_KEY:"re_shared"})).toBe(false);
  expect(arrivalIntakeOpen("live",url,{...settings,ARRIVAL_ORDERS_LIVE_INTAKE:"no"})).toBe(false);
  expect(arrivalIntakeOpen("live","https://preview.goeast.ai",settings)).toBe(false);
  expect(arrivalIntakeOpen("live",url,settings)).toBe(true);
  expect(arrivalIntakeOpen("test","https://preview.goeast.ai",{})).toBe(true);
  expect(arrivalNoticeSettings("test","https://preview.goeast.ai",settings)).toBeNull();
  expect(arrivalNoticeSettings("live",url,settings)?.prefix).toBe("[GoEast Arrival Orders]");
});

it("drops all checkout-return parameters except a single valid local order id",()=>{
  const id="0665012a-ddd9-4f34-8ba2-5607363a2466";
  expect(cleanArrivalReturn({id,signature:"test-only",customer_id:"ignore"})).toEqual({id,redirectTo:"/shanghai-arrival-check/order?id="+id});
  expect(cleanArrivalReturn({id:["a",id],checkout_id:"ignore"})).toEqual({id:"",redirectTo:"/shanghai-arrival-check/order"});
  expect(cleanArrivalReturn({id})).toEqual({id,redirectTo:null});
});
