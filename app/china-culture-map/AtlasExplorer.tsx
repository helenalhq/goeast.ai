"use client";

import { useState, useSyncExternalStore, type CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { atlasStopHref, cityAtlas, type AtlasCity, type AtlasStop } from "@/lib/cultural-atlas";
import { PHILOSOPHER_SLUGS } from "@/lib/types";
import { logEvent } from "@/lib/analytics";
import styles from "./atlas.module.css";

const connections = [
  "M390 92 C 473 110, 502 151, 492 192",
  "M492 192 Q 500 282, 378 328",
  "M378 328 Q 327 309, 264 248",
  "M264 248 Q 178 263, 138 220",
  "M138 220 Q 175 130, 390 92",
  "M264 248 Q 305 151, 390 92"
];

const subscribeOrigin = () => () => {};
const browserOrigin = () => window.location.origin;
const publicOrigin = () => "https://www.goeast.ai";

function updateAddress(city: string, stop: string) {
  const url = new URL(window.location.href);
  url.searchParams.set("city", city);
  url.searchParams.set("stop", stop);
  window.history.replaceState(null, "", url);
}

export default function AtlasExplorer({ initialCity, initialStop }: { initialCity: AtlasCity; initialStop: AtlasStop }) {
  const [{ city, stop }, setSelection] = useState({ city: initialCity, stop: initialStop });
  const [copyState, setCopyState] = useState("");
  const origin = useSyncExternalStore(subscribeOrigin, browserOrigin, publicOrigin);
  const sharePath = atlasStopHref(city.id, stop.id) + "#field-note";
  const shareUrl = origin + sharePath;
  async function copyNote() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyState("Link copied.");
    } catch {
      setCopyState("Select and copy the link above.");
    }
  }
  const number = String(cityAtlas.findIndex(item => item.id === city.id) + 1).padStart(2, "0");

  function selectCity(next: AtlasCity, source: "map" | "list") {
    if (next.id === city.id) return;
    setSelection({ city: next, stop: next.stops[0] });
    setCopyState("");
    updateAddress(next.id, next.stops[0].id);
    logEvent("culture_atlas_city_selected", { city: next.id, source });
  }

  function selectStop(next: AtlasStop) {
    if (next.id === stop.id) return;
    setSelection({ city, stop: next });
    setCopyState("");
    updateAddress(city.id, next.id);
    logEvent("culture_atlas_stop_selected", { city: city.id, stop: next.id });
  }

  return (
    <div id="explore" className={styles.explorer}>
      <section className={styles.mapPanel} aria-labelledby="mapTitle">
        <div className={styles.panelTitle}>
          <div><p className={styles.eyebrow}>01 / Explore by place</p><h2 id="mapTitle">Where are you headed?</h2></div>
          <span className={styles.liveTag}>● 5 cities</span>
        </div>
        <div className={styles.map} role="group" aria-label="Map pins">
          <svg aria-hidden="true" className={styles.chart} viewBox="0 0 600 400" preserveAspectRatio="none">
            <defs>
              <pattern id="atlas-grid" width="38" height="36" patternUnits="userSpaceOnUse"><path d="M 38 0 H 0 V 36" fill="none" stroke="#5b8380" strokeOpacity=".24" strokeWidth=".7"/></pattern>
              <radialGradient id="atlas-paper"><stop stopColor="#29453e"/><stop offset="1" stopColor="#182f2d"/></radialGradient>
            </defs>
            <rect width="600" height="400" fill="url(#atlas-paper)"/>
            <rect x="0" y="0" width="600" height="400" fill="url(#atlas-grid)"/>
            <g fill="none" stroke="#88a89a" opacity=".24" strokeWidth=".7">
              {Array.from({ length: 10 }).map((_, i) => <path key={i} transform={`translate(${i * 7},${i * 7})`} d="M-143 141 C -70 39, 15 53, 72 67 S 170 100, 207 82 S 230 22, 329 -7 S 481 -35, 514 -80"/>)}
              {Array.from({ length: 9 }).map((_, i) => <path key={i} transform={`translate(${i * 4},${i * 8})`} d="M498 -24 C 567 7, 536 79, 581 120 S 627 126, 656 175 M-61 321 C 63 386, 113 333, 187 324 S 305 332, 294 420"/>)}
            </g>
            <g fill="none" stroke="#ccb584" strokeWidth="1.5" strokeDasharray="3 6" opacity=".57">
              {connections.map(path => <path key={path} d={path}/>)}
            </g>
            <g transform="translate(63,72)" stroke="#c6ac7e" fill="none" opacity=".8" strokeWidth="1">
              <circle r="21"/><circle r="16" opacity=".55"/><path d="M 0 -15 L 4 -3 L 13 0 L 4 3 L 0 15 L -4 3 L -13 0 L -4 -3 Z"/>
              <path d="M 0 -12 L 2 0 L 0 5 L -2 0 Z" fill="#c6ac7e"/>
            </g>
            <text x="59" y="40" fontSize="11" fill="#dec7a0">N</text>
          </svg>
          {cityAtlas.map(item => (
            <button
              key={item.id}
              aria-label={item.name}
              aria-pressed={city.id === item.id}
              type="button"
              data-city={item.id}
              style={{ "--pin-x": item.x + "%", "--pin-y": item.y + "%" } as CSSProperties}
              className={styles.pin}
              onClick={() => selectCity(item, "map")}
            >
              <span className={styles.dot} aria-hidden="true"/>
              <span className={styles.pinLabel} aria-hidden="true">{item.name}<span lang="zh-CN">{item.zh}</span></span>
            </button>
          ))}
        </div>
        <div className={styles.mapNote}><span aria-hidden="true">···</span> Schematic city map · not travel directions</div>
        <div role="group" aria-label="Choose a city" className={styles.switches}>
          {cityAtlas.map(item => (
            <button key={item.id} type="button" aria-pressed={city.id === item.id} onClick={() => selectCity(item, "list")}>
              {item.name} <span lang="zh-CN">{item.zh}</span>
            </button>
          ))}
        </div>
        <a className={styles.noteJump} href="#field-note">Read the {city.name} field note <span aria-hidden="true">↓</span></a>
      </section>
      <section id="field-note" tabIndex={-1} className={styles.panel} aria-labelledby="fieldNoteTitle">
        <div className={styles.fieldHeader}><p className={styles.eyebrow}>02 / Field note <span aria-hidden="true">·</span> {number}</p><p className={styles.place}>{city.name} <span lang="zh-CN">{city.zh}</span></p></div>
        {city.stops.length > 1 && (
          <div role="group" aria-label="Choose a landmark" className={styles.stops}>
            {city.stops.map(item => <button key={item.id} type="button" aria-pressed={stop.id === item.id} onClick={() => selectStop(item)}>{item.tab}</button>)}
          </div>
        )}
        <p className={styles.srOnly} role="status">{city.name}: {stop.place}</p>
        <div className={styles.feature} key={stop.id}>
          <div className={styles.story}>
            <p className={styles.landmark}>{stop.place}</p>
            <h2 id="fieldNoteTitle">{stop.title}</h2>
            <p className={styles.lede}>{stop.intro}</p>
          </div>
          <div className={styles.portrait} aria-hidden="true">
            <Image src={`/images/${stop.art}.png`} sizes="(min-width: 950px) 98px, 74px" alt="" fill preload={stop.id === "fish-bridge"}/>
            <span lang="zh-CN">{stop.stamp}</span>
          </div>
        </div>
        <div className={styles.detail}>
          <div className={styles.meta}><span>{stop.evidence}</span><span>{stop.time}</span></div>
          <p className={styles.cnPlace} lang="zh-CN">{stop.placeZh}</p>
          <p><strong>Look for</strong> {stop.lookFor}</p>
          <p><strong>Fit it in</strong> {stop.fit}</p>
          <a className={styles.visitJump} href={"#visit-" + city.id}>See the {city.name} visit plan <span aria-hidden="true">↓</span></a>
          <ul aria-label="Related thinkers" className={styles.people}>
            {stop.thinkers.map(slug => <li key={slug}><Link href={`/philosophers/${slug}`}>{PHILOSOPHER_SLUGS[slug].name} <span lang="zh-CN">{PHILOSOPHER_SLUGS[slug].name_zh}</span></Link></li>)}
          </ul>
          <details className={styles.share}>
            <summary>Share this field note</summary>
            <label htmlFor="atlas-share-url">Field note link</label>
            <div><input id="atlas-share-url" value={shareUrl} readOnly onFocus={event => event.target.select()} />
            <button type="button" onClick={copyNote}>Copy link</button></div>
            <p aria-live="polite">{copyState}</p>
          </details>
          <div className={styles.fieldLinks}>
            <Link href={`/china-arrival-guide/${city.id}`} onClick={() => logEvent("culture_atlas_guide_clicked", { city: city.id, stop: stop.id })}>{city.name} airport guide <span aria-hidden="true">↗</span></Link>
            <a href="#trip-help">Arrival, hotel and itinerary examples <span aria-hidden="true">↓</span></a>
            <a href={stop.source.href} target="_blank" rel="noreferrer">{stop.source.label} <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </section>
    </div>
  );
}
