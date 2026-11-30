"use client";

import Link from "next/link";
import { logEvent } from "@/lib/analytics";

export default function StartArrivalLink({ className }: { className: string }) {
  return <Link className={className} href="/shanghai-arrival-check/order"
    onClick={() => logEvent("arrival_order_start_clicked", { source: "product_page" })}>
    Start your arrival check
  </Link>;
}
