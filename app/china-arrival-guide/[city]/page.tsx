import Link from "next/link";
import BackupKitFeature from "@/components/BackupKitFeature";
import { notFound } from "next/navigation";
import { arrivalFiveCityVisible } from "@/lib/arrival-orders-runtime";
import JsonLd from "@/components/JsonLd";
import { ARRIVAL_HUB, ARRIVAL_REVIEWED, BEIJING_TRANSFER_REVIEWED, SHANGHAI_SAMPLE, arrivalCities, arrivalMetadata, cityArrivalPath } from "@/lib/arrival-guides";

type Props = { params: Promise<{ city: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return arrivalCities.map(city => ({ city: city.slug }));
}

async function resolveCity(params: Props["params"]) {
  const { city } = await params;
  return arrivalCities.find(item => item.slug === city) ?? notFound();
}

export async function generateMetadata({ params }: Props) {
  const city = await resolveCity(params);
  return arrivalMetadata(
    cityArrivalPath(city.slug),
    city.slug==="shanghai" ? "Shanghai Airport to Hotel: Pudong (PVG), Hongqiao & Late Arrivals" :
    city.slug==="beijing" ? "Beijing Airports: PEK vs PKX, Transfers & Hotel Routes" :
      `${city.name} Airport to Hotel Guide (${city.airports.map(a => a.code).join(" & ")})`,
    city.slug==="shanghai" ? "Compare Shanghai Pudong and Hongqiao airport transfers. Plan your hotel route by train or official taxi, with a late-night and no-data backup." :
    city.slug==="beijing" ? "Compare Beijing Capital (PEK) and Daxing (PKX). See which trains serve each airport and what to check before booking a connection between them." : city.summary,
  );
}

export default async function CityArrivalGuide({ params }: Props) {
  const city = await resolveCity(params);
  const fiveCity = arrivalFiveCityVisible();
  return (
    <div className="mx-auto max-w-4xl space-y-7 px-4 py-7 sm:px-6 sm:py-12">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "China Airport Arrival Guide", item: "https://www.goeast.ai" + ARRIVAL_HUB },
        { "@type": "ListItem", position: 2, name: city.name + " Airport Arrival Guide", item: "https://www.goeast.ai" + cityArrivalPath(city.slug) },
      ] }} />
      <p className="text-sm"><Link href={ARRIVAL_HUB} className="font-semibold text-[#12564b] underline underline-offset-4">China Airport Arrival Guide</Link> / {city.name}</p>
      <header className="rounded-3xl bg-[#103f37] p-6 text-white sm:p-9">
        <p className="text-xs font-bold uppercase tracking-widest text-[#b4dfd1]">{city.airports.map(a => a.code).join(" · ")} <span aria-hidden="true">/</span> Airport arrival</p>
        <h1 className="mt-2 text-balance text-4xl font-bold tracking-tight sm:text-5xl">{city.name}: from airport to hotel</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-[#e2f4ee]">{city.summary}</p>
        <p className="mt-4 text-sm text-[#c2e1d6]">Sources checked <time dateTime={ARRIVAL_REVIEWED}>November 29, 2026</time> · Recheck your schedule before travel.</p>
      </header>
      <section aria-labelledby="airports">
        <h2 id="airports" className="text-2xl font-bold">Plan from your arrival airport</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {city.airports.map(a => <article key={a.code} className="rounded-xl border border-[#c8ddd5] bg-white p-5">
            <h3 className="font-bold">{a.code} · {a.name}</h3>
            <p lang="zh-CN" className="mt-1 text-sm text-ink/75">{a.chinese}</p>
            <p className="mt-3 leading-relaxed">{a.option}</p>
            <a className="mt-3 inline-block font-semibold text-[#12564b] underline underline-offset-4" href={a.source}>{a.code} transport source</a>
          </article>)}
        </div>
      </section>
      {city.slug === "beijing" && <section className="rounded-xl border border-[#c8ddd5] bg-[#edf7f3] p-5" aria-labelledby="pek-vs-pkx">
        <h2 id="pek-vs-pkx" className="scroll-mt-24 text-xl font-bold">How far apart are PEK and PKX, and can I transfer between them?</h2>
        <p className="mt-2 leading-relaxed"><strong>Capital (PEK) and Daxing (PKX) are separate airports.</strong> Beijing’s city government describes them as nearly 70 km apart. Use the actual terminal-to-terminal route for your travel time; the distance alone is not a connection estimate.</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          <li>Read both airport codes on your bookings before paying. If the codes differ, allow for an overland transfer, not a move between terminals.</li>
          <li>Check the inter-airport bus in the right direction and at your actual time. If using a taxi, check traffic and the drop-off terminal. The two airport express trains use different lines and require additional connections.</li>
          <li>Allow for immigration when applicable, baggage collection, and bag drop and security for the next flight. If you are booking separately, ask the airline what happens if you miss the onward flight before relying on a tight connection.</li>
        </ol>
        <p className="mt-3 text-sm">Sources checked <time dateTime={BEIJING_TRANSFER_REVIEWED}>December 11, 2026</time>:{" "}
          <a href="https://english.beijing.gov.cn/investinginbeijing/Investmentnews/202312/t20231211_3494978.html" className="font-semibold text-[#12564b] underline underline-offset-4">Beijing’s airport overview</a>{" · "}
          <a href="https://www.bcia.com.cn/jcbs.html" className="font-semibold text-[#12564b] underline underline-offset-4">Capital Airport bus routes</a>{" · "}
          <a href="https://english.beijing.gov.cn/specials/beijingservice/pkx/trafficsix/index.html" className="font-semibold text-[#12564b] underline underline-offset-4">Daxing ground transport</a>.
        </p>
      </section>}
      <section className="rounded-xl border border-sand bg-white p-5" aria-labelledby="late">
        <h2 id="late" className="text-xl font-bold">What if I land after the last train?</h2>
        <p className="mt-2 leading-relaxed">{city.late}</p>
        <p className="mt-3 text-sm">Save the hotel details offline. Ask airport staff about available payment options before committing to a ride; don’t assume a foreign card or payment app will always work.</p>
      </section>
      {city.slug === "shanghai" && <section className="rounded-xl border border-[#c8ddd5] bg-[#edf7f3] p-5" aria-labelledby="pudong-after-dark">
        <h2 id="pudong-after-dark" className="text-xl font-bold">Pudong Airport to your hotel after dark</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          <li>Start from when you expect to clear baggage claim and immigration, not the scheduled landing time. Check the last usable connection all the way to your hotel.</li>
          <li>If the train connection is uncertain, follow the official taxi signs at your actual terminal. Confirm how you can pay before the ride.</li>
          <li>Before you fly, save the hotel’s Chinese name, street address and phone number offline. Ask the hotel how to handle late check-in.</li>
        </ol>
        <p className="mt-3 text-sm"><a href="https://www.shairport.com/enpd/czc/index.html" className="font-semibold text-[#12564b] underline underline-offset-4">Pudong Airport’s official taxi information</a></p>
        <p className="mt-4 text-sm">Already booked your flight and hotel at PVG? <Link href={SHANGHAI_SAMPLE} className="font-bold text-[#12564b] underline underline-offset-4">See what a personalized Shanghai airport-to-hotel plan includes</Link>. <Link href={SHANGHAI_SAMPLE+"#examples"} className="font-semibold text-[#12564b] underline underline-offset-4">View the free samples.</Link></p>
      </section>}
      <section className="rounded-xl border border-sand bg-white p-5" aria-labelledby="local-question">
        <h2 id="local-question" className="text-xl font-bold">{city.question}</h2>
        <p className="mt-2 leading-relaxed">{city.answer}</p>
        <p className="mt-3"><a href={city.source} className="font-semibold text-[#12564b] underline underline-offset-4">{city.sourceLabel}</a></p>
      </section>
      <BackupKitFeature source="arrival_city" />
      {fiveCity&&<section className="rounded-xl border border-[#c8ddd5] bg-[#edf7f3] p-5">
        <h2 className="text-xl font-bold">Already booked your flight and hotel?</h2>
        <p className="mt-2">Check whether we can verify your {city.name} arrival. For eligible trips, a personalized airport-to-hotel plan costs US$12.90 once and includes a backup route and a Chinese address card. The eligibility check and sample are free.</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
          <Link className="font-bold text-[#12564b] underline" href={SHANGHAI_SAMPLE}>Check your arrival for free</Link>
          <Link className="font-semibold text-[#12564b] underline" href={SHANGHAI_SAMPLE+"#examples"}>See a free sample</Link>
        </div>
      </section>}
      <nav aria-label="Other arrival cities" className="flex flex-wrap gap-x-5 gap-y-3 border-t border-sand pt-5 text-sm font-semibold text-[#12564b]">
        {arrivalCities.filter(other => other.slug !== city.slug).map(other => <Link key={other.slug} className="underline underline-offset-4" href={cityArrivalPath(other.slug)}>{other.name} airport guide</Link>)}
      </nav>
    </div>
  );
}
