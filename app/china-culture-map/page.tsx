import type { Metadata } from "next";
import Link from "next/link";
import { atlasStopHref, ATLAS_REVIEWED, cityAtlas, CULTURE_ATLAS_PATH, fieldTrips, resolveAtlasSelection } from "@/lib/cultural-atlas";
import { PHILOSOPHER_SLUGS } from "@/lib/types";
import AtlasExplorer from "./AtlasExplorer";
import styles from "./atlas.module.css";

const title = "China Culture Map: Beijing, Shanghai & Beyond | GoEast";
const description = "Find something to look for at places already on your China trip: the Summer Palace, Shanghai Museum, Qingcheng, Dazu and old Guangzhou.";
export const metadata: Metadata = {
  title, description, alternates: { canonical: CULTURE_ATLAS_PATH },
  openGraph: { title, description, type: "website", url: CULTURE_ATLAS_PATH },
  ...(process.env.VERCEL_ENV !== "production" ? { robots: { index: false, follow: false } } : {}),
};

type Query = Record<string, string | string[] | undefined>;
function first(input: string | string[] | undefined) { return typeof input === "string" ? input : undefined; }

export default async function ChinaCultureMap({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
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
            <p className={styles.heroCopy}>A different way to see the places already on your trip. Pick a city, find a landmark, and know what to look for when you get there.</p>
          </div>
          <div className={styles.heroAside} aria-hidden="true">
            <div className={styles.seal} lang="zh-CN">行<span>思</span></div>
            <span lang="zh-CN">循着思想家的足迹</span>
            <small>A CULTURAL ATLAS · CHINA</small>
          </div>
        </header>
        <AtlasExplorer key={city.id + "/" + stop.id} initialCity={city} initialStop={stop} />
        <section aria-labelledby="atlas-index" className={styles.index}>
          <div className={styles.sectionLabel}><p className={styles.eyebrow}>03 / Plan your visit</p><h2 id="atlas-index">On your route?</h2><p>Start with a place you already plan to visit. Each field note gives you one thing to notice and a way to fit it in.</p></div>
          <nav aria-label="All five city field notes" className={styles.cityIndex}>
            {cityAtlas.map((item, i) => <Link key={item.id} href={atlasStopHref(item.id, item.stops[0].id) + "#field-note"}>
              <span className={styles.indexNum}>0{i + 1}</span><strong>{item.name}</strong><span>{item.stops[0].place}</span><span aria-hidden="true">↗</span>
            </Link>)}
          </nav>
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
      </div>
    </article>
  );
}
