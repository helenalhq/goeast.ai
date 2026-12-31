import ArrivalCoverageLink from "@/components/arrival-coverage-link";
import Link from "next/link";
import BackupKitFeature from "@/components/BackupKitFeature";
import { ARRIVAL_HUB, SHANGHAI_SAMPLE, arrivalCities, arrivalMetadata, cityArrivalPath } from "@/lib/arrival-guides";

export const metadata = arrivalMetadata(
  ARRIVAL_HUB,
  "China Airport Arrival Guide: From Airport to Hotel",
  "Free airport-to-hotel guides for Shanghai, Beijing, Guangzhou, Chongqing and Chengdu. Check the right airport, late-night transport and offline backups.",
);

export default function ArrivalGuideHub() {
  return (
    <div className="mx-auto max-w-6xl space-y-9 px-4 py-7 sm:px-6 sm:py-12">
      <p className="text-sm"><Link href="/china-travel-guide" className="font-semibold text-[#12564b] underline underline-offset-4">China Travel Guide</Link> / Airport arrival</p>
      <header className="rounded-3xl bg-[#103f37] p-6 text-white sm:p-10">
        <p className="text-xs font-bold uppercase tracking-widest text-[#b4dfd1]">First trip to China · Free guides</p>
        <h1 className="mt-2 max-w-3xl text-balance text-4xl font-bold tracking-tight sm:text-5xl">From the airport to your hotel in China</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-[#e2f4ee]">Start with the airport code on your ticket. Then choose a route for your arrival time and save a backup that works if your phone loses signal.</p>
      </header>
      <section aria-labelledby="choose-city">
        <h2 id="choose-city" className="text-2xl font-bold">Choose your arrival city</h2>
        <p className="mt-2 text-ink/75">Five cities, eight airports. Each guide links to the sources you can use to double-check your trip.</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {arrivalCities.map(city => (
            <li key={city.slug}>
              <Link href={cityArrivalPath(city.slug)} className="block h-full rounded-xl border border-[#c8ddd5] bg-white p-5 text-[#12332e] hover:border-[#12564b] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#12564b]">
                <h3 className="text-lg font-bold">{city.name} airport guide →</h3>
                <p className="mt-1 text-sm text-[#34594f]">{city.airports.map(airport => airport.code + " · " + airport.name).join(" / ")}</p>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-ink/75">
          Don’t see your city? <ArrivalCoverageLink className="font-semibold text-[#12564b] underline underline-offset-4" />
        </p>
      </section>
      <section className="rounded-2xl border border-sand bg-white p-6" aria-labelledby="before-flying">
        <h2 id="before-flying" className="text-2xl font-bold">What should I save before flying?</h2>
        <p className="mt-2 max-w-3xl leading-relaxed">Save your flight number, operating airline and airport code, plus your hotel’s exact Chinese address, branch and phone number. Screenshot them. Check the last usable connection after baggage claim, and identify a staffed transport option if your data or mobile payment fails.</p>
        <p className="mt-4"><Link href={SHANGHAI_SAMPLE + "#examples"} className="font-semibold text-[#12564b] underline underline-offset-4">See a free Shanghai airport-to-hotel report sample</Link></p>
        <p className="mt-2 text-sm text-ink/75">These guides are free. The Shanghai sample shows a separate personalized report; this guide does not take bookings or payments.</p>
      </section>
      <BackupKitFeature source="arrival_hub" />
    </div>
  );
}
