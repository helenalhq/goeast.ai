import { isDecisionOfferEnabled } from "./decision-config";
import { decisionLiveRuntime } from "./decision-live-runtime-config";

export function decisionReportAccessConfigured(userId?: string) {
  return isDecisionOfferEnabled(userId) || !!decisionLiveRuntime()?.ownerDsn;
}

// New purchases are retired; access remains independent of checkout configuration.
export function decisionReportOfferConfigured() { return false; }
export function decisionReportPublicCheckoutConfigured() { return false; }
export function decisionReportOfferForUser(_userId: string): { mode: null; canary: boolean } {
  return { mode: null, canary: false };
}
