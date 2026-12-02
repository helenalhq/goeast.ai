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
it("recognizes the exact CKG ibis but never substitutes another location or treats recognition as a route",()=>{
  expect(findPreviewArrivalProfile("CKG",ibis)).toMatchObject({id:"accor-b7l0",route:null});
  expect(findPreviewArrivalProfile("CKG","ibis Chongqing Airport")).toBeNull();
  expect(findPreviewArrivalProfile("CKG","全季酒店（重庆中央公园店）")).toBeNull();
});
it.each([["CKG",ibis,"SQ818"],["CTU",shuangliu,"CX986"],["TFU",tianfu,"SQ846"]])(
  "does not consume a flight lookup or open checkout before ground evidence for %s",async(airport,hotel,flight)=>{
    const lookup=vi.fn();
    expect(await checkPreviewOrderEvidence({airport,hotel,flight,date:"2026-12-03"},{lookup}))
      .toEqual({state:"hold",reason:"route_unverified",checkoutAllowed:false});
    expect(lookup).not.toHaveBeenCalled();
  });
