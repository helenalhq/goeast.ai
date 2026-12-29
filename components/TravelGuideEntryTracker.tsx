"use client";

import { useEffect, useRef } from "react";
import { logEvent } from "@/lib/analytics";
import { recordTravelGuideEntry } from "@/lib/travel-geo-measurement";

export default function TravelGuideEntryTracker({ source }: { source: "translation_guide" | "didi_guide" | "rail_guide" | "itinerary_service" }) {
  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (recorded.current === source) return;
    recorded.current = source;
    const context = recordTravelGuideEntry(source, document.referrer, window.location.search);
    logEvent(source === "itinerary_service" ? "itinerary_service_viewed" : "travel_guide_entry_viewed", context);
  }, [source]);
  return null;
}
