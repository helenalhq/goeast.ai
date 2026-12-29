import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { hotelPublicEntryOpen } from "@/lib/hotel-checkout.mjs";
import { itineraryDiscoveryOpen } from "@/lib/itinerary-preview/discovery";
import { travelServices } from "@/lib/travel-service-discovery";
import TravelServiceLink from "@/components/TravelServiceLink";
import { atlasVisitPlans } from "@/lib/cultural-visit-plans";
import { atlasStopHref, ATLAS_REVIEWED, cityAtlas, CULTURE_ATLAS_PATH, fieldTrips, resolveAtlasSelection } from "@/lib/cultural-atlas";
import { PHILOSOPHER_SLUGS } from "@/lib/types";
import AtlasExplorer from "./AtlasExplorer";
import styles from "./atlas.module.css";

const title = "China Culture Map: Landmark Visit Plans for 5 Cities | GoEast";
const description = "Plan cultural stops in Beijing, Shanghai, Chengdu, Chongqing and Guangzhou. See what to look for at famous landmarks and how to fit them into your China trip.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: CULTURE_ATLAS_PATH },
  openGraph: { title, description, type: "website", url: CULTURE_ATLAS_PATH },
  ...(process.env.VERCEL_ENV !== "production" ? { robots: { index: false, follow: false } } : {}),
};

type Query = Record<string, string | string[] | undefined>;
function first(input: string | string[] | undefined) { return typeof input === "string" ? input : undefined; }

export default async function ChinaCultureMap({ searchParams }: { searchParams: Promise<Query> }) {
  const [query, requestHeaders] = await Promise.all([searchParams, headers()]);
  const host = requestHeaders.get("host");
  const publicSite = host === "www.goeast.ai" && process.env.VERCEL_ENV === "production";
  const offerOpen = { arrival: publicSite, hotel: hotelPublicEntryOpen(host), itinerary: publicSite && itineraryDiscoveryOpen() };
  const { city, stop } = resolveAtlasSelection(first(query.city), first(query.stop));
  return (
    <article className={styles.atlas}>
      <div className={styles.wrap}>
        <nav aria-label="Breadcrumb" className={styles.crumb}>
          <Link href="/">GoEast</Link><span aria-hidden="true">/</span><Link href="/china-travel-guide">China Travel</Link><span aria-hidden="true">/</span><span aria-current="page">Culture Map</span>
        </nav>
        <header className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>GoEast field guide <span aria-hidden="true">/</span> 01</p>
            <h1>China through<br className={styles.heroBreak}/> <em>its thinkers.</em></h1>
            <p className={styles.heroCopy}>Turn familiar landmarks into memorable stops. Find Zhuangzi at the Summer Palace, read a bronze like a historian in Shanghai, or make time for a Daoist mountain near Chengdu.</p>
            <div className={styles.heroActions}>
              <a href="#explore">Explore the map <span aria-hidden="true">↓</span></a>
              <a href="#atlas-index">See the five visit plans</a>
            </div>
          </div>
          <div className={styles.heroAside} aria-hidden="true">
            <div className={styles.seal} lang="zh-CN">行<span>思</span></div>
            <span lang="zh-CN">循着思想家的足迹</span>
            <small>A CULTURAL ATLAS · CHINA</small>
          </div>
        </header>
        <AtlasExplorer key={city.id + "/" + stop.id} initialCity={city} initialStop={stop} />
        <section aria-labelledby="atlas-index" className={styles.index}>
          <div className={styles.sectionLabel}><p className={styles.eyebrow}>03 / Make it a visit</p><h2 id="atlas-index">Five ways to fit culture into your trip.</h2><p>Start with a place already on your route. Each plan tells you what to see first and what to check before you go.</p></div>
          <div className={styles.plans}>
            {cityAtlas.map((item, i) => {
              const plan = atlasVisitPlans[item.id];
              return (
                <article key={item.id} id={"visit-" + item.id} aria-labelledby={"visit-title-" + item.id} className={styles.plan}>
                  <div className={styles.planTop}><p><span aria-hidden="true">0{i + 1}</span> {item.name} <span lang="zh-CN">{item.zh}</span></p><span>{plan.scope}</span></div>
                  <h3 id={"visit-title-" + item.id}><span className={styles.srOnly}>{item.name}: </span>{plan.title}</h3>
                  <ol>{plan.steps.map(step => <li key={step}>{step}</li>)}</ol>
                  <p className={styles.planAhead}><strong>Before you go</strong> {plan.planAhead}</p>
                  <div className={styles.planLinks}>
                    <Link href={atlasStopHref(item.id, item.stops[0].id) + "#field-note"}>Read the field note</Link>
                    <a href={plan.visitorUrl} target="_blank" rel="noreferrer">Visitor information <span aria-hidden="true">↗</span></a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
        <section aria-labelledby="side-trips" className={styles.extensions}>
          <div className={styles.sectionLabel}><p className={styles.eyebrow}>04 / Go a little further</p><h2 id="side-trips">More if you’re already nearby.</h2><p>Keep these for a longer trip. There is no reason to visit every stop to follow the story.</p></div>
          <div className={styles.tripGrid}>
            {fieldTrips.map((trip, i) => (
              <article key={trip.id} id={trip.id} className={styles.trip}>
                <p className={styles.eyebrow}>Field note 0{i + 6} <span aria-hidden="true">·</span> {trip.city} <span lang="zh-CN">{trip.cityZh}</span></p>
                <h3>{trip.title}</h3><p>{trip.text}</p>
                <ul className={styles.people} aria-label="Related thinkers">{trip.thinkers.map(slug => <li key={slug}><Link href={`/philosophers/${slug}`}>{PHILOSOPHER_SLUGS[slug].name}</Link></li>)}</ul>
                <p><a href={trip.source.href} target="_blank" rel="noreferrer">{trip.source.label} <span aria-hidden="true">↗</span></a></p>
              </article>
            ))}
          </div>
          <div className={styles.supplement}>
            <p><strong>Want a trip specifically about Confucius?</strong> The <a href="https://whc.unesco.org/en/list/704" target="_blank" rel="noreferrer">Qufu heritage sites</a> are a worthwhile separate option. You don’t need that detour to use the Beijing field note.</p>
            <Link href="/china-travel-guide">Back to the practical travel guide <span aria-hidden="true">↗</span></Link>
          </div>
          <p className={styles.date}>Editorial sources checked <time dateTime={ATLAS_REVIEWED}>11 December 2026</time>. Check opening times, reservations, transport and displays directly before traveling.</p>
        </section>
        <section id="trip-help" aria-labelledby="trip-help-title" className={styles.tripHelp}>
          <div className={styles.sectionLabel}>
            <p className={styles.eyebrow}>05 / Book with more confidence</p>
            <h2 id="trip-help-title">Need help planning the rest?</h2>
            <p>The map and visit plans are free. If you’re still deciding how to get in, where to stay or how to fit it all together, start with a sample.</p>
          </div>
          <div className={styles.services}>
            {travelServices.map((service, i) => {
              const example = { arrival: "arrival", hotel: "hotel", itinerary: "itinerary" }[service.id];
              // The isolated Vercel preview host does not serve the live itinerary intake.
              const sample = publicSite || service.id === "itinerary" ? service.sample : "https://www.goeast.ai" + service.sample;
              return (
                <article key={service.id} className={styles.service}>
                  <p className={styles.eyebrow}>0{i + 1} / {["Land smoothly", "Pick a base", "Connect the cities"][i]}</p>
                  <h3>{service.question}</h3>
                  <p><strong>{service.title}</strong> {service.result}</p>
                  <TravelServiceLink href={sample} service={service.id} source="culture_atlas" type="sample" className={styles.sampleLink}>See a free {example} example <span aria-hidden="true">↗</span></TravelServiceLink>
                  {offerOpen[service.id] && <div className={styles.serviceOffer}>
                    {service.id !== "arrival" && <span>{service.price} · one-time</span>}
                    <TravelServiceLink href={service.href} service={service.id} source="culture_atlas" type="offer">{service.primary} <span aria-hidden="true">→</span></TravelServiceLink>
                  </div>}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </article>
  );
}
