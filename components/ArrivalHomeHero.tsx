import Link from "next/link";
import { ARRIVAL_HUB, SHANGHAI_SAMPLE, arrivalCities, cityArrivalPath } from "@/lib/arrival-guides";
import ArrivalHomeOfferLink from "./ArrivalHomeOfferLink";

const focusLight = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c9f5df]";
const focusDark = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]";

function TripIcon({ kind }: { kind: "arrival" | "hotel" }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full border border-[#bcd6ca] bg-[#e7f3ec] text-[#155548]">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        {kind === "arrival" ? <><circle cx="5" cy="6" r="2" /><circle cx="19" cy="18" r="2" /><path d="M7 6h8a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h8" /></> : <><path d="M3 19V6m18 13v-7a3 3 0 0 0-3-3h-6v7M3 16h18M3 11h5a2 2 0 0 1 2 2v3" /></>}
      </svg>
    </span>
  );
}

export default function ArrivalHomeHero({ fiveCity = false, orderingClosed = false, hotelOrderingOpen = false }: { fiveCity?: boolean; orderingClosed?: boolean; hotelOrderingOpen?: boolean } = {}) {
  return (
    <section id="airport-arrival" aria-labelledby="arrival-home-title" className="border-b border-[#2d584f] bg-[#122f2b] text-white">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-11">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-1 sm:mb-7">
          <div>
            <p className="text-xs font-bold tracking-[.17em] text-[#a6dfcb] uppercase">GoEast · China travel</p>
            <h1 id="arrival-home-title" className="mt-2 text-3xl leading-[1.12] font-bold tracking-tight text-balance sm:text-5xl">What do you need for your China trip?</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#d8eae4] sm:text-base">Plan your airport transfer, choose where to stay, or browse free airport guides.</p>
          </div>
          <Link href="#arrival-home-guides" className={`inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#d5f7e9] underline decoration-[#7aab9a] underline-offset-4 ${focusLight}`}>
            Skip to free guides <span aria-hidden="true">↓</span>
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <section aria-labelledby="arrival-home-offer-title" className="flex min-w-0 flex-col rounded-2xl border border-[#d9e6df] bg-[#f7fbf8] p-4 text-[#12352e] shadow-lg sm:p-6">
            <div className="flex items-center gap-3">
              <TripIcon kind="arrival" />
              <p className="text-xs font-bold tracking-[.12em] text-[#285a4d] uppercase">Airport transfer · after booking</p>
            </div>
            <h2 id="arrival-home-offer-title" className="mt-3 text-xl leading-tight font-bold tracking-tight sm:text-2xl">How do I get to my hotel?</h2>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-[#334e46]">Get a route matched to your flight, an offline backup, and your hotel’s Chinese address to show the driver.</p>
            <div className="mt-4 border-t border-[#d7e7de] pt-3">
              {orderingClosed ? (
                <p className="text-sm text-[#334e46]">Sample only for now</p>
              ) : (
                <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-[#334e46]">
                  <strong className="text-lg text-[#102d26]">US$12.90</strong>
                  <span>one-time · {fiveCity ? "selected routes in five cities" : "Shanghai Pudong (PVG)"}</span>
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                {!orderingClosed && <ArrivalHomeOfferLink fiveCity={fiveCity} />}
                <Link href={SHANGHAI_SAMPLE + "#examples"} className={`inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4 ${focusDark}`}>See an arrival sample</Link>
              </div>
            </div>
          </section>

          <section aria-labelledby="hotel-home-offer-title" className="flex min-w-0 flex-col rounded-2xl border border-[#e0d9c6] bg-[#fffaf0] p-4 text-[#232e25] shadow-lg sm:p-6">
            <div className="flex items-center gap-3">
              <TripIcon kind="hotel" />
              <p className="text-xs font-bold tracking-[.12em] text-[#615029] uppercase">Hotel decision · before booking</p>
            </div>
            <h2 id="hotel-home-offer-title" className="mt-3 text-xl leading-tight font-bold tracking-tight sm:text-2xl">Which hotel should I book?</h2>
            <p className="mt-2 flex-1 text-sm leading-relaxed text-[#4e5548]">Already shortlisted two hotels? See which fits your itinerary, when to pick the other, and what to check before booking.</p>
            <div className="mt-4 border-t border-[#e6ddc8] pt-3">
              <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-[#4e5548]">
                <strong className="text-lg text-[#232e25]">US$9.90</strong>
                <span>one-time · <span className="font-semibold">{hotelOrderingOpen ? "Your two shortlisted hotels" : "Sample only for now"}</span></span>
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
                {hotelOrderingOpen && <Link href="/china-travel-cards/hotel" className={`inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#155548] px-4 text-sm font-bold text-white hover:bg-[#103d34] ${focusDark}`}>Compare my hotels <span aria-hidden="true">→</span></Link>}
                <Link href="/china-travel-cards/hotel/sample" className={`inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#7b7054] px-4 text-sm font-bold text-[#343d30] hover:bg-[#f1e9d6] ${focusDark}`}>
                  See a hotel comparison <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </section>
        </div>

        <section id="arrival-home-guides" aria-labelledby="arrival-home-guides-title" className="mt-3 scroll-mt-6 rounded-xl border border-[#50766c] bg-[#1a3b35] px-4 py-3 sm:mt-4 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-x-5">
            <div>
              <h2 id="arrival-home-guides-title" className="text-base font-bold sm:text-lg">Just looking for airport guides?</h2>
              <p className="mt-0.5 text-sm text-[#d8eae4]">Free guides for five cities. No sign-in needed.</p>
            </div>
            <Link href={ARRIVAL_HUB} className={`inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-[#d5f7e9] underline underline-offset-4 ${focusLight}`}>
              Browse airport guides <span aria-hidden="true">→</span>
            </Link>
          </div>
          <ul className="mt-2 flex flex-wrap gap-2">
            {arrivalCities.map(city => (
              <li key={city.slug}>
                <Link href={cityArrivalPath(city.slug)} className={`inline-flex min-h-11 items-center rounded-lg border border-[#6a9387] px-3 text-sm font-semibold text-white hover:bg-[#30554d] ${focusLight}`}>{city.name}</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
