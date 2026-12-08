import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { arrivalPreviewAuthOptions } from "@/lib/arrival-preview-auth";
import PrintCard from "./print-card";
import s from "./travel-cards.module.css";

export const dynamic="force-dynamic";
export const metadata:Metadata={title:"China Travel Decision Cards | GoEast",robots:{index:false,follow:false}};

const hotelLinks={
  andaz:"https://www.hyatt.com/andaz/en-US/shaaz-andaz-xintiandi-shanghai/hotel-info",
  bund:"https://www.hyatt.com/grand-hyatt/en-US/shang-hyatt-on-the-bund-shanghai/hotel-info?hotelId=4521",
  area:"https://english.shanghai.gov.cn/en-Latest-WhatsNew/20261029/c7111612c8b742a8bd6d7baffae3e7b3.html",
  cn:"https://www.hyatt.com/zh-CN/destinations/shanghai",
  metro:"https://www.hyatt.com/andaz/zh-CN/shaaz-andaz-xintiandi-shanghai/faqs",
};
const railLinks={
  buyer:"https://www.12306.cn/en/",
  rules:"https://help.12306.cn/cms/answer/h5/001531826595438842083440b580b2e0",
  pattern:"https://www.trip.com/trains/china/route/shanghai-hongqiao-to-hangzhou-east/",
  station:"https://english.shanghai.gov.cn/en-Transportation/20250126/484b92f86eeb49d7b26086d25010d782.html",
};
function Source({href,children}:{href:string;children:React.ReactNode}){
  return <a href={href} target="_blank" rel="noreferrer">{children} ↗</a>;
}
export default function Page(){
 if(process.env.VERCEL_ENV==="production") notFound();
 return <main className={s.page}>
  <header className={s.hero}><p className={s.kicker}>GOEAST / CHINA TRAVEL DESK</p>
   <h1>Get one China travel decision off your list.</h1>
   <p>Know which hotel to choose, what to book next, or how to get in after dark. One clear answer, with sources and a fallback.</p>
   <div className={s.actions}><a className={s.primary} href="#hotel-sample">See a hotel decision</a><a className={s.secondary} href="#rail-sample">See a rail decision</a></div>
   <p className={s.note}>Preview · Two worked samples · No checkout for the new cards</p>
  </header>
  <nav className={s.products} aria-label="Decision cards">
   <article><span>01 / ARRIVAL · EXISTING</span><h2>Airport to hotel</h2><p>Landing plan, fallback and your hotel’s Chinese address.</p><a href="https://www.goeast.ai/china-arrival-check">View existing Arrival Check ↗</a></article>
   <article><span>02 / STAY · SAMPLE</span><h2>Which hotel should I book?</h2><p>Pick the base that fits your actual days, not just the best reviews.</p><a href="#hotel-sample">Read the full hotel card ↓</a>{arrivalPreviewAuthOptions()&&<p><a href="/china-travel-cards/hotel">Submit a staff test request ↗</a></p>}</article>
   <article><span>03 / MOVE · SAMPLE</span><h2>How should I get there?</h2><p>Pick the transport and the right station, with a booking date and a fallback.</p><a href="#rail-sample">Read the full rail card ↓</a></article>
  </nav>
  <section className={s.sample} id="hotel-sample"><div className={s.sectionTop}><div><p className={s.kicker}>SAMPLE 01 / STAY</p><h2>Choose Xintiandi for this Shanghai stay</h2></div><PrintCard target="hotel-sample"/></div>
   <p className={s.context}>Fictional brief: 3 nights, two adults, two days around Xintiandi, Fuxing Park and Huaihai Road, one evening at the Bund. You already shortlisted Andaz Xintiandi and Hyatt on the Bund. No stay dates or room budget were supplied.</p>
   <div className={s.verdict}><strong>Pick Andaz Xintiandi if both are within your budget.</strong><p>It puts your two daytime plans in the Xintiandi–Fuxing Park area. Make the Bund a separate evening rather than putting the waterfront at the center of all three days.</p></div>
   <div className={s.compare}><article><h3>Best fit · Andaz Xintiandi</h3><p>88 Songshan Road. Hyatt lists its closest metro stop as Site of the First CPC National Congress · South Huangpi Road, Line 1. The city guide groups Xintiandi, Sinan Mansions and Fuxing Park into one walkable area.</p><p lang="zh-CN" className={s.driver}>上海新天地安达仕酒店 · 上海市嵩山路88号</p><Source href={hotelLinks.andaz}>Official property</Source></article>
     <article><h3>Pick instead · Hyatt on the Bund</h3><p>199 Huangpu Road. Choose it if the waterfront and skyline are the point of the stay, or if its room terms are much better. Check the room type if the view matters; don’t assume every room has it.</p><p lang="zh-CN" className={s.driver}>上海外滩茂悦大酒店 · 上海市黄浦路199号</p><Source href={hotelLinks.bund}>Official property</Source></article></div>
   <h3>Book in this order</h3><ol><li>Compare the same dates, party size, room type and cancellation deadline on the two property pages.</li><li>Select the exact Andaz Xintiandi branch if it fits. Do not confuse it with Andaz Shanghai Xujiahui; use the Songshan Road address on the booking.</li><li>Save the Chinese driver line above. Keep dining and waterfront plans flexible if your arrival slips.</li></ol>
   <p className={s.limit}>Checked Dec 8, 2026: property identities and published addresses, hotel-reported metro access and the neighborhood layout. Not checked: availability, rates, room view or walking times for your dates.</p>
   <div className={s.sources}><Source href={hotelLinks.cn}>Hyatt Chinese directory</Source><Source href={hotelLinks.metro}>Hotel metro information</Source><Source href={hotelLinks.area}>Shanghai city guide</Source></div>
  </section>
  <section className={s.sample} id="rail-sample"><div className={s.sectionTop}><div><p className={s.kicker}>SAMPLE 02 / MOVE</p><h2>Take the train from Shanghai to Hangzhou</h2></div><PrintCard target="rail-sample"/></div>
   <p className={s.context}>Fictional brief: Jan 12, 2027; two adults, starting in central Shanghai with luggage, flexible arrival near West Lake in the afternoon. No connecting flight or fixed afternoon appointment.</p>
   <div className={s.verdict}><strong>Start with a direct train from Shanghai Hongqiao to Hangzhou East.</strong><p>Look for a late-morning or early-afternoon departure. On this trip that is a better starting plan than flying: you want to reach Hangzhou city, not connect to another flight.</p></div>
   <div className={s.compare}><article><h3>Search these exact stations</h3><p>From <b lang="zh-CN">上海虹桥</b> (Shanghai Hongqiao railway station), to <b lang="zh-CN">杭州东</b> (Hangzhou East). Shanghai Railway Station, Shanghai Hongqiao Airport and Hangzhou West are different stops.</p><Source href={railLinks.station}>Shanghai station guide</Source></article>
   <article><h3>Fallback if your preferred window is full</h3><p>First look for another direct departure on the same station pair that is compatible with check-in. If you switch to a different station, recalculate the hotel-to-station leg before accepting it. Do not build a non-refundable appointment around the reference timetable.</p><Source href={railLinks.pattern}>Reference route</Source></article></div>
   <h3>What to do next</h3><ol><li>Set a reminder for <strong>Dec 29, 2026, China time</strong>, the expected ordinary sale date for Jan 12 under the 15-day inclusive rule. Check the station-specific sale time and any changes with 12306.</li><li>Search the exact route on <Source href={railLinks.buyer}>12306</Source>. Compare the live departure, station and tickets for both passengers before paying.</li><li>After booking, save the full station names in Chinese. For a taxi, show <span lang="zh-CN">请送我到上海虹桥火车站，不是虹桥机场航站楼。</span></li></ol>
   <p className={s.limit}>Checked Dec 8, 2026: the corridor exists and the ordinary sale rule. Jan 12 train numbers, times, price and seats are not confirmed. A route listing can contain other station pairs: verify each result before booking.</p>
   <div className={s.sources}><Source href={railLinks.rules}>12306 advance sale rule</Source><Source href={railLinks.pattern}>Published corridor examples</Source></div>
  </section>
 </main>;
}
