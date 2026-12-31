import {expect,it,vi} from "vitest";
import {decisionReportAccessConfigured,decisionReportOfferConfigured,decisionReportPublicCheckoutConfigured,decisionReportOfferForUser} from "@/lib/decision-report-availability";
vi.mock("@/lib/decision-config",()=>({isDecisionOfferEnabled:()=>true}));
vi.mock("@/lib/decision-live-runtime-config",()=>({decisionLiveRuntime:()=>({ownerDsn:"fixture"})}));
it("retires public and signed-in offer creation without removing existing owner access",()=>{expect(decisionReportAccessConfigured("legacy-owner")).toBe(true);expect(decisionReportOfferConfigured()).toBe(false);expect(decisionReportPublicCheckoutConfigured()).toBe(false);expect(decisionReportOfferForUser("legacy-owner")).toEqual({mode:null,canary:false});});
