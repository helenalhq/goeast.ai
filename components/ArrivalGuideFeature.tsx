import Link from "next/link";
import { ARRIVAL_HUB, SHANGHAI_SAMPLE, arrivalCities } from "@/lib/arrival-guides";

export default function ArrivalGuideFeature() {
  return (
    <section id="airport-arrival" aria-labelledby="arrival-feature-title" className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-8">
      <div className="grid items-center gap-5 rounded-2xl border border-[#b9d8cf] bg-[#edf7f3] p-5 text-[#12332e] sm:p-7 md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#296457]">Free airport guides</p>
          <h2 id="arrival-feature-title" className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">Landing in China? Plan your ride to the hotel.</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#34594f] sm:text-base">
            Check the right airport, compare rail and taxi, and save a backup for a late landing or a phone that won’t connect.
          </p>
          <p className="mt-2 text-sm font-medium">{arrivalCities.map(city => city.name).join(" · ")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 md:flex-col md:items-start">
          <Link href={ARRIVAL_HUB} className="rounded-lg bg-[#12564b] px-4 py-3 text-sm font-bold text-white hover:bg-[#0b4037] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#12564b]">Find your airport guide →</Link>
          <Link href={SHANGHAI_SAMPLE + "#examples"} className="py-2 text-sm font-semibold text-[#12564b] underline underline-offset-4">See a free report sample</Link>
        </div>
      </div>
    </section>
  );
}
