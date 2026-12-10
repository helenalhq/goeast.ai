import {expect,test} from "vitest";
import {issueHotelWorkGrant,verifyHotelWorkGrant} from "../hotel-work-grant.mjs";

const key="synthetic_test_key_for_exact_order_only";
const id="e0162178-3c9f-4c6e-81d5-364e184c9182";
const checkoutId="ch_synthetic_HotelCheck";
const now=Date.parse("2099-01-01T00:00:00Z");
const claim={id,checkoutId,paidAt:new Date(now)};
test("a signed hotel work grant is stable for email retries and loses access at expiry",()=>{
 const capability=issueHotelWorkGrant(claim,key,now);
 expect(capability).toBeTruthy();
 expect(issueHotelWorkGrant(claim,key,now+30_000)).toBe(capability);
 expect(verifyHotelWorkGrant(capability,id,key,now)).toEqual({checkout:checkoutId});
 expect(verifyHotelWorkGrant(capability,id,key,now+12*3600_000)).toBeNull();
 expect(verifyHotelWorkGrant(capability,id,key+"other",now)).toBeNull();
 expect(verifyHotelWorkGrant(capability,"a34e370d-526a-4030-84cf-c16e8dcfb5d0",key,now)).toBeNull();
 expect(issueHotelWorkGrant({...claim,paidAt:null},key,now)).toBeNull();
 expect(issueHotelWorkGrant({...claim,paidAt:new Date(now+60_001)},key,now)).toBeNull();
 expect(issueHotelWorkGrant({...claim,checkoutId:"prod_invalid"},key,now)).toBeNull();
});
