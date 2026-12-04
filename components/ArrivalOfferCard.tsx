import Link from "next/link";
import { ARRIVAL_HUB, SHANGHAI_SAMPLE } from "@/lib/arrival-guides";

export default function ArrivalOfferCard({ placement, fiveCity=false, orderingClosed=false }: { placement: "home" | "pricing"; fiveCity?:boolean; orderingClosed?:boolean }) {
  const offer = fiveCity ? "China Arrival Check" : "Shanghai Arrival Check";
  const home = placement === "home";
  const title = `arrival-offer-${placement}`;
  if (home) return (
    <aside aria-labelledby={title} className="border-b border-sand bg-[#edf7f3] px-4 text-[#17483e]">
      <div className="mx-auto flex min-h-11 max-w-6xl flex-wrap items-center justify-center gap-x-2 text-center text-sm sm:justify-between">
        <p id={title} className="hidden text-sm font-medium sm:block">Planning a trip to China?</p>
        <Link href={SHANGHAI_SAMPLE} className="inline-flex min-h-11 flex-wrap items-center justify-center gap-x-2 px-1 font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#17483e]">
          <span>{offer}</span>
          <span className="font-normal">· US$12.90{orderingClosed?" · orders not open":""}</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </aside>
  );
  return (
    <section aria-labelledby={title} className="mb-12">
      <div className="grid items-center gap-6 rounded-2xl bg-[#143b35] p-5 text-white sm:p-7 md:grid-cols-[minmax(0,1fr)_auto] md:gap-10">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#b8ebd8]">{orderingClosed?"Free airport guides · five cities":fiveCity?"Travel to China · Selected routes in five cities":"Travel to China · Shanghai Pudong (PVG)"}</p>
          <h2 id={title} className="mt-2 text-balance text-2xl font-bold tracking-tight sm:text-3xl">{offer}</h2>
          <p className="mt-2 max-w-xl text-pretty text-sm leading-relaxed text-[#e2efec] sm:text-base">
            A personalized airport-to-hotel plan for your flight and hotel. Get a primary route, an offline backup, and a Chinese address card you can show your driver.
          </p>
          <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-sm text-[#e2efec]">
            <strong className="text-lg text-white">US$12.90</strong>
            <span>per trip · one-time price · no subscription</span>
            {orderingClosed&&<span className="font-semibold">· Orders not open</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 md:max-w-60 md:flex-col md:items-stretch">
          <Link href={SHANGHAI_SAMPLE} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#d3f4e7] px-4 py-2.5 text-center text-sm font-bold text-[#12372f] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            {orderingClosed?"See report details":"Check report eligibility"} <span aria-hidden="true">→</span>
          </Link>
          <Link href={SHANGHAI_SAMPLE + "#examples"} className="inline-flex min-h-11 items-center justify-center px-1 text-center text-sm font-semibold text-white underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            View free samples
          </Link>
          <Link href={ARRIVAL_HUB} className="inline-flex min-h-11 items-center justify-center px-1 text-center text-sm text-[#cfebe3] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
            Browse free airport guides
          </Link>
        </div>
      </div>
    </section>
  );
}
