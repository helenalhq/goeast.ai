"use client";

import { Analytics } from "@vercel/analytics/next";
import { redactAnalyticsEvent } from "@/lib/travel-geo-measurement";

export default function PrivacyAnalytics() {
  return <Analytics beforeSend={redactAnalyticsEvent} />;
}
