import Link from "next/link";
import { ARRIVAL_HUB, SHANGHAI_SAMPLE, arrivalCities, cityArrivalPath } from "@/lib/arrival-guides";
import { HOTEL_SAMPLE_PATH, travelServices, type TravelServiceId } from "@/lib/travel-service-discovery";
import ArrivalHomeOfferLink from "./ArrivalHomeOfferLink";
import TravelServiceLink from "./TravelServiceLink";
import BackupKitFeature from "./BackupKitFeature";
import { BACKUP_KIT_PATH } from "@/lib/backup-kit";

const [, hotel, itinerary] = travelServices;
const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]";
const offer = `inline-flex min-h-11 items-center rounded-lg bg-[#155548] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#103d34] ${focus}`;
const sample = `inline-flex min-h-11 items-center rounded px-1 py-1 text-sm font-semibold text-[#155548] underline underline-offset-4 ${focus}`;
const card = "flex min-w-0 flex-col rounded-2xl border border-[#d9e6df] bg-[#f9fcfa] p-4 text-[#12352e] shadow-md sm:p-5";
const title = "mt-2.5 scroll-mt-24 text-xl leading-tight font-bold tracking-tight";
const jumpLink = "inline-flex min-h-11 items-center justify-center rounded-lg border border-[#5e8a7e] bg-[#204139] px-1.5 text-center text-xs font-semibold text-[#e4f4ed] hover:bg-[#31574e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9f5df]";
const price = "mt-3 flex flex-wrap items-baseline gap-x-2 border-t border-[#d7e7de] pt-2.5 text-sm text-[#334e46]";

function TripIcon({ kind }: { kind: TravelServiceId }) {
  return (
    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-[#bcd6ca] bg-[#e7f3ec] text-[#155548]">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        {kind === "arrival" ? <><circle cx="5" cy="6" r="2" /><circle cx="19" cy="18" r="2" /><path d="M7 6h8a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h8" /></> :
          kind === "hotel" ? <path d="M3 19V6m18 13v-7a3 3 0 0 0-3-3h-6v7M3 16h18M3 11h5a2 2 0 0 1 2 2v3" /> :
            <><path d="M8 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M8 11h8m-8 4h5" /><rect x="8" y="2.5" width="8" height="4" rx="1" /></>}
      </svg>
    </span>
  );
}

function CardLabel({ kind, children }: { kind: TravelServiceId; children: React.ReactNode }) {
  return <div className="flex items-center gap-2.5"><TripIcon kind={kind} /><p className="text-[0.72rem] font-bold tracking-[.11em] text-[#2c5950] uppercase">{children}</p></div>;
}

const travelGuides = [
  ["/insights/china-high-speed-rail-12306-guide", "Book high-speed rail"],
  ["/insights/alipay-vs-wechat-pay-foreigner", "Pay with Alipay or WeChat"],
  ["/insights/china-esim-foreigner-guide", "Set up an eSIM"],
  ["/insights/google-maps-in-china-alternatives", "Find a maps app"],
  ["/insights/top-10-apps-for-china-travel", "Choose your travel apps"],
] as const;

type Props = { fiveCity?: boolean; orderingClosed?: boolean; hotelOrderingOpen?: boolean; itineraryOrderingOpen?: boolean; preview?: boolean };

export default function ArrivalHomeHero({ fiveCity = false, orderingClosed = false, hotelOrderingOpen = false, itineraryOrderingOpen = false, preview = false }: Props = {}) {
  const showItinerary = itineraryOrderingOpen || preview;
  return (
    <>
      <section aria-labelledby="arrival-home-title" className="border-b border-[#2d584f] bg-[#122f2b] bg-[radial-gradient(ellipse_at_top_right,#285849_0%,transparent_65%)] text-white">
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
          <p className="text-xs font-bold tracking-[.17em] text-[#a6dfcb] uppercase">GoEast · Practical China travel</p>
          <h1 id="arrival-home-title" className="mt-3 max-w-3xl text-3xl leading-[1.1] font-bold tracking-tight text-balance sm:text-5xl">Get ready for your first China trip.</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#d8eae4] sm:text-base">Free, practical guides to booking trains, getting from the airport, paying with your phone and staying connected. Save what matters before you go.</p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link href="#arrival-home-guides" className="inline-flex min-h-11 items-center rounded-lg bg-[#d5f7e9] px-4 py-2 text-sm font-bold text-[#12352e] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c9f5df]">Browse free guides <span aria-hidden="true" className="ml-2">↓</span></Link>
            <Link href={BACKUP_KIT_PATH} className="inline-flex min-h-11 items-center rounded px-1 text-sm font-semibold text-[#d5f7e9] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#c9f5df]">Offline PDF kit · Free sample</Link>
          </div>
        </div>
      </section>

      <section id="arrival-home-guides" aria-labelledby="free-travel-guides-title" className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-7 sm:px-6 sm:pt-9">
        <div className="rounded-2xl border border-[#ded7c7] bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-x-6">
            <div>
              <h2 id="free-travel-guides-title" className="font-serif text-2xl font-bold text-ink">Free travel guides</h2>
              <p className="mt-1 text-sm text-[#4a5148]">Get the essentials sorted before you go. No sign-in needed.</p>
            </div>
            <Link href="/china-travel-guide" className={sample}>View all China travel guides <span aria-hidden="true" className="ml-1.5">→</span></Link>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-5 border-b border-[#eee5d7] pb-1">
            {travelGuides.map(([href, label]) => <Link key={href} href={href} className={sample}>{label}</Link>)}
          </div>
          <section aria-labelledby="arrival-home-guides-title" className="mt-2 flex flex-wrap items-center gap-x-5">
            <h3 id="arrival-home-guides-title" className="sr-only">Just looking for airport guides?</h3>
            <Link href={ARRIVAL_HUB} className={sample}>Browse airport guides <span aria-hidden="true" className="ml-1.5">→</span></Link>
            <ul className="flex flex-wrap gap-x-2">
              {arrivalCities.map(city => <li key={city.slug}><Link href={cityArrivalPath(city.slug)} className={`inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium text-[#405b4b] hover:bg-[#e7f3ec] hover:text-[#155548] ${focus}`}>{city.name}</Link></li>)}
            </ul>
          </section>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        <BackupKitFeature source="home" />
      </div>

      <section id="airport-arrival" aria-labelledby="home-optional-reports" className="mx-auto mt-7 max-w-6xl scroll-mt-20 px-4 sm:mt-9 sm:px-6">
        <div className="rounded-2xl border border-[#2d584f] bg-[#122f2b] p-4 text-white sm:p-6">
          <h2 id="home-optional-reports" className="font-serif text-2xl font-bold">Optional personalized trip reports</h2>
          <p className="mb-4 mt-1 text-sm leading-relaxed text-[#d8eae4]">Need help with your own route or hotel choice? These are optional services; free guides and examples are always available.</p>
          <nav aria-label="Jump to a trip service" className={`mb-3 grid gap-1.5 md:hidden ${showItinerary ? "grid-cols-3" : "grid-cols-2"}`}>
            <Link href="#arrival-home-offer-title" className={jumpLink}>Airport transfer</Link>
            <Link href="#hotel-home-offer-title" className={jumpLink}>Hotel choice</Link>
            {showItinerary && <Link href="#home-itinerary-title" className={jumpLink}>Itinerary review</Link>}
          </nav>

          <div role="group" aria-label="Personalized trip planning" className={`grid gap-3 sm:gap-4 ${showItinerary ? "md:grid-cols-3" : "sm:grid-cols-2"}`}>
            <section aria-labelledby="arrival-home-offer-title" className={card}>
              <CardLabel kind="arrival">Arrival report</CardLabel>
              <h3 id="arrival-home-offer-title" className={title}>How do I get to my hotel?</h3>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#334e46]">Get a route matched to your flight, an offline backup, and your hotel’s address in Chinese.</p>
              <div className={price}>
                {orderingClosed ? <span>Sample only for now</span> : <><strong className="text-lg text-[#102d26]">US$12.90</strong><span>{fiveCity ? "selected routes in five cities" : "Shanghai Pudong (PVG)"}</span></>}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3">
                {!orderingClosed && <ArrivalHomeOfferLink fiveCity={fiveCity} />}
                <TravelServiceLink href={SHANGHAI_SAMPLE + "#examples"} source="home" service="arrival" type="sample" className={sample}>See an arrival sample</TravelServiceLink>
              </div>
            </section>

            <section aria-labelledby="hotel-home-offer-title" className={card}>
              <CardLabel kind="hotel">Hotel decision card</CardLabel>
              <h3 id="hotel-home-offer-title" className={title}>Which hotel should I book?</h3>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#334e46]">Share two shortlisted hotels. Get a clear pick for your plans, plus what to check before booking.</p>
              <div className={price}><strong className="text-lg text-[#102d26]">US$9.90</strong><span>{hotelOrderingOpen ? "per comparison" : "Sample only for now"}</span></div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3">
                {hotelOrderingOpen && <TravelServiceLink href={hotel.href} service="hotel" source="home" type="offer" className={offer}>Compare my hotels <span aria-hidden="true" className="ml-1.5">→</span></TravelServiceLink>}
                <TravelServiceLink href={HOTEL_SAMPLE_PATH} service="hotel" source="home" type="sample" className={sample}>See a hotel comparison</TravelServiceLink>
              </div>
            </section>

            {showItinerary && <section aria-labelledby="home-itinerary-title" className={card}>
              <CardLabel kind="itinerary">Itinerary review</CardLabel>
              <h3 id="home-itinerary-title" className={title}>Does my route make sense?</h3>
              <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[#334e46]">Get your route, transfers and booking order reviewed. A rough route is enough.</p>
              <div className={price}><strong className="text-lg text-[#102d26]">US$19.90</strong><span>{itineraryOrderingOpen ? "per trip · submit for free first" : "Sample only in this preview"}</span></div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3">
                {itineraryOrderingOpen && <TravelServiceLink href={itinerary.href} service="itinerary" source="home" type="offer" className={offer}>Review my itinerary <span aria-hidden="true" className="ml-1.5">→</span></TravelServiceLink>}
                <TravelServiceLink href={itinerary.sample} service="itinerary" source="home" type="sample" className={sample}>See an itinerary example</TravelServiceLink>
              </div>
            </section>}
          </div>
        </div>
      </section>

    </>
  );
}
