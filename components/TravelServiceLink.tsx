"use client";

import Link from "next/link";
import { logEvent } from "@/lib/analytics";

export default function TravelServiceLink({ href, children, service, source, type, className }: {
  href: string; children: React.ReactNode; service: "arrival" | "hotel" | "itinerary";
  source: "home" | "travel_guide" | "pricing" | "esim_guide" | "maps_guide" | "apps_guide" | "rail_guide" | "translation_guide" | "didi_guide" | "culture_atlas" | "hotel_sample" | "itinerary_sample" | "itinerary_service"; type: "offer" | "sample"; className?: string;
}) {
  return <Link href={href} className={className} onClick={() => logEvent("travel_service_link_clicked", { service, source, type })}>{children}</Link>;
}
