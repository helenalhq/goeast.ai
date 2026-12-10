import {expect,test} from "vitest";
import {hotelCheckoutWindow,hotelWindowOpen,hotelWasLate} from "../hotel-checkout.mjs";
const now = new Date("2026-12-10T08:00:00.000Z"); // 16:00 China time
test("only give a new quote with time to deliver before check-in, in China time",()=>{
 expect(hotelCheckoutWindow("2026-12-10",now)).toBeNull();
 expect(hotelCheckoutWindow("2026-12-11",now)).toBeNull();
 const w=hotelCheckoutWindow("2026-12-12",now);
 expect(w).toEqual({payBy:"2026-12-10T08:30:00.000Z",readyBy:"2026-12-10T20:00:00.000Z"});
 expect(hotelCheckoutWindow("2026-12-10",new Date("2026-12-09T03:00:00Z"))).not.toBeNull();
 expect(hotelCheckoutWindow("2026-02-30",now)).toBeNull();
});
test("expired or legacy unpaid requests cannot get a checkout",()=>{
 const w=hotelCheckoutWindow("2026-12-12",now)!;
 expect(hotelWindowOpen(w,new Date("2026-12-10T08:29:59.999Z"))).toBe(true);
 expect(hotelWindowOpen(w,new Date("2026-12-10T08:30:00.000Z"))).toBe(false);
 expect(hotelWindowOpen({payBy:null,readyBy:null},now)).toBe(false);
});
test("use verified provider payment time, not webhook processing time",()=>{
 const w=hotelCheckoutWindow("2026-12-12",now)!;
 expect(hotelWasLate(w.payBy,"2026-12-10T08:29:59.999Z")).toBe(false);
 expect(hotelWasLate(w.payBy,"2026-12-10T08:30:00.000Z")).toBe(true);
 expect(hotelWasLate(null,"2026-12-10T08:30:00.000Z")).toBe(true);
});
