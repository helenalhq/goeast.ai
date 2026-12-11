"use client";

import Link from "next/link";
import { SHANGHAI_SAMPLE } from "@/lib/arrival-guides";
import { logEvent } from "@/lib/analytics";

export default function ArrivalHomeOfferLink({fiveCity=false}:{fiveCity?:boolean}={}) {
  return (
    <Link href={SHANGHAI_SAMPLE}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#155548] px-4 py-2.5 text-center text-sm font-bold text-white hover:bg-[#103d34] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]"
      onClick={() => {
        logEvent("arrival_home_offer_clicked", { source: "home_hero" });
        logEvent("travel_service_link_clicked", { service: "arrival", source: "home", type: "offer" });
      }}>
      {fiveCity?"Check my trip coverage":"Check my Pudong trip"} <span aria-hidden="true">→</span>
    </Link>
  );
}
