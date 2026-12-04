import Link from "next/link";
import { ARRIVAL_HUB, SHANGHAI_SAMPLE, arrivalCities, cityArrivalPath } from "@/lib/arrival-guides";
import ArrivalHomeOfferLink from "./ArrivalHomeOfferLink";

const focusLight = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c9f5df]";
const focusDark = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]";

export default function ArrivalHomeHero({fiveCity=false, orderingClosed=false}:{fiveCity?:boolean; orderingClosed?:boolean}={}) {
  return (
    <section id="airport-arrival" aria-labelledby="arrival-home-title" className="border-b border-[#2d584f] bg-[#122f2b] text-white">
      <div className="mx-auto grid max-w-6xl min-w-0 gap-6 px-4 py-8 sm:gap-8 sm:px-6 sm:py-12 lg:grid-cols-[1fr_0.85fr] lg:items-start lg:gap-12 lg:pt-14 lg:pb-10">
        <div>
          <p className="text-xs font-bold tracking-[.17em] text-[#a6dfcb] uppercase">GoEast · China arrivals</p>
          <h1 id="arrival-home-title" className="mt-3 text-3xl leading-[1.1] font-bold tracking-tight text-balance sm:text-5xl">
            Landing in China? Know how you’ll get to your hotel.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-[#d8eae4] sm:mt-5 sm:text-lg">
            Plan your airport transfer before you fly. Know what to do if you land late, miss the last train, or can’t get online.
          </p>
        </div>

        <section aria-labelledby="arrival-home-offer-title" className="min-w-0 rounded-2xl border border-[#d9e6df] bg-[#f7fbf8] p-5 text-[#12352e] shadow-lg sm:p-6">
          <p className="inline-flex rounded-full bg-[#dcefe6] px-3 py-1 text-xs font-bold text-[#164a3d]">{orderingClosed?"Free guides · five cities":fiveCity?"Selected routes · five cities":"Shanghai Pudong (PVG) only"}</p>
          <h2 id="arrival-home-offer-title" className="mt-3 text-xl font-bold tracking-tight sm:text-2xl">Your personalized arrival report</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#334e46]">For your flight and hotel: a recommended route, an offline backup, and a Chinese address card for your driver.</p>
          <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-sm">
            <strong className="text-xl text-[#102d26]">US$12.90</strong>
            <span>{orderingClosed?"one-time price · orders not open":"one-time · no charge to submit your trip"}</span>
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <ArrivalHomeOfferLink fiveCity={fiveCity} orderingClosed={orderingClosed} />
            <Link href={SHANGHAI_SAMPLE + "#examples"} className={`inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 ${focusDark}`}>See a free sample</Link>
          </div>
        </section>

        <section aria-labelledby="arrival-home-guides-title" className="rounded-xl border border-[#477167] bg-[#1a3b35] p-4 sm:p-5 lg:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="arrival-home-guides-title" className="text-base font-bold sm:text-lg">Free airport guides for five cities</h2>
            <Link href={ARRIVAL_HUB} className={`inline-flex min-h-11 items-center text-sm font-semibold text-[#d5f7e9] underline underline-offset-4 ${focusLight}`}>Compare all airports <span className="ml-1" aria-hidden="true">→</span></Link>
          </div>
          <ul className="mt-1 flex flex-wrap gap-2">
            {arrivalCities.map(city => (
              <li key={city.slug}>
                <Link href={cityArrivalPath(city.slug)} className={`inline-flex min-h-11 items-center rounded-lg border border-[#527b70] px-3 text-sm font-semibold text-white hover:bg-[#30554d] ${focusLight}`}>{city.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
