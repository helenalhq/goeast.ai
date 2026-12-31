import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import BackupKitDownload from "@/components/BackupKitDownload";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import { getKitConfig } from "@/lib/backup-kit-access";
export const dynamic = "force-dynamic";
import { generateFAQJsonLd } from "@/lib/faq-templates";
import { BACKUP_KIT_PATH, BACKUP_KIT_PRICE, BACKUP_KIT_REVIEWED, BACKUP_KIT_TITLE, backupKitSamplePath } from "@/lib/backup-kit";

const title = "China Airport & Rail Backup Kit | Offline PDF for China Travelers";
const description = "Download a free 3-page airport and train transfer backup PDF for China: Shanghai and Beijing airport checks, missed 12306 trains, and bilingual offline travel cards. No sign-in or payment for the sample.";
const canonical = "https://www.goeast.ai" + BACKUP_KIT_PATH;
export const metadata: Metadata = {
  title, description, alternates: { canonical },
  openGraph: { title, description, url: canonical, type: "website", siteName: "GoEast.ai" },
  twitter: { card: "summary_large_image", title, description },
  ...(process.env.VERCEL_ENV === "preview" ? { robots: { index: false, follow: false, googleBot: { index: false, follow: false } } } : {}),
};
const makeFaqs = (live:boolean) => [
  { question: "What is the China Airport & Rail Backup Kit?",
    answer: "An offline, printable travel preparation tool for checking airport and railway stations, preparing alternatives when a connection fails, and showing bilingual phrases. The free three-page sample is available now. "+(live?"The complete 17-page edition is available as a one-time purchase.":"The full edition is not available for live purchase yet."),
    questionZh: "这份机场与铁路换乘备选工具包是什么？", answerZh: "它是可离线保存和打印的旅行准备工具，包含机场车站识别、换乘备选决策及双语沟通短语。目前可免费下载三页样例。"+(live?"17页完整版可一次性购买。":"17页完整版尚未开放正式购买。") },
  { question: "Can I download the sample without signing in?",
    answer: "Yes. The three-page PDF sample is free, requires no account or payment, and can be saved to your phone or printed before your trip.",
    questionZh: "可以不登录直接下载吗？", answerZh: "可以。三页 PDF 样例免费，无需账户或付款，可提前保存到手机或打印。" },
  { question: "Can this kit book or change a train ticket for me?",
    answer: "No. It does not book tickets, change reservations, check live seats or guarantee connections. Use the original booking channel and check current rules, schedules and availability on your travel date.",
    questionZh: "工具包可以帮我购票或改签吗？", answerZh: "不能。它不提供订票、改签、实时余票查询或换乘保证。请通过原购票渠道核实出行当天规则、时刻和余票。" },
  { question: "How much will the full kit cost?",
    answer: live ? "The complete PDF costs US$5.99 once, plus any applicable taxes shown at checkout. Download it after payment; no GoEast account required." : "The proposed one-time price is US$5.99. Live checkout is not available yet. Download the free sample to see the format.",
    questionZh: "完整版多少钱？", answerZh: live ? "完整版 PDF 一次性收费 5.99 美元，税费如适用将在结账时显示。付款后下载，无需 GoEast 账号。" : "计划一次性定价 5.99 美元。正式付款入口目前尚未开放，可以先体验免费样例。" },
];

export default function BackupKitPage() {
  const config = getKitConfig();
  const live = config?.mode === "prod";
  const testCheckout = config?.mode === "test";
  const faqs = makeFaqs(live);
  return <>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: BACKUP_KIT_TITLE, description, url: canonical, dateModified: BACKUP_KIT_REVIEWED, isPartOf: { "@type": "WebSite", name: "GoEast.ai", url: "https://www.goeast.ai/" } }} />
    {live && <JsonLd data={{"@context":"https://schema.org","@type":"Product",name:BACKUP_KIT_TITLE,description:"17-page offline PDF for airport and rail connections in China, with bilingual assistance cards and printable worksheets.",image:"https://www.goeast.ai/images/backup-kit-sample-spread.jpg",brand:{"@type":"Brand",name:"GoEast.ai"},offers:{"@type":"Offer",price:"5.99",priceCurrency:"USD",availability:"https://schema.org/InStock",url:canonical}}}/>}
    <section className="border-b border-[#2d584f] bg-[#122f2b] bg-[radial-gradient(ellipse_at_top_right,#285849_0%,transparent_65%)] text-white">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-12">
        <p className="text-xs font-bold uppercase tracking-[.15em] text-[#a6dfcb]">GoEast travel toolkit · Downloadable PDF</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-balance sm:text-5xl">{BACKUP_KIT_TITLE}</h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#d8eae4] sm:text-lg">Save an offline backup before you fly. Know which station you need, what to do if a train connection breaks, and what to show staff when you cannot explain it in Chinese.</p>
        <div className="mt-5 inline-flex rounded-full border border-[#719b8c] px-3 py-1.5 text-sm font-semibold text-[#d5f7e9]">Free 3-page sample · No account needed{live ? " · Complete PDF " + BACKUP_KIT_PRICE + " once" : ""}</div>
      </div>
    </section>
    <div className="mx-auto grid max-w-5xl gap-5 px-4 py-7 sm:px-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <aside aria-labelledby="kit-download-heading" className="h-fit rounded-2xl border border-[#bfd3c7] bg-[#edf5ef] p-5 sm:p-6 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1">
        <p className="text-xs font-bold uppercase tracking-widest text-[#2c5950]">Save before you go</p>
        <h2 id="kit-download-heading" className="mt-2 font-serif text-2xl font-bold text-[#12352e]">Free sample</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#334e46]">English PDF with Chinese travel phrases. 3 pages. Save offline or print.</p>
        <div className="mt-4"><BackupKitDownload source="kit_page"/></div>
        <div className="mt-5 border-t border-[#bfd3c7] pt-4 text-sm leading-relaxed text-[#334e46]">
          <p className="font-bold text-[#12352e]">{live?"Complete PDF":"Planned full kit"} · {BACKUP_KIT_PRICE} one-time</p>
          {live ? <>
            <p className="mt-1">17-page PDF · one-time purchase. Download directly after verified payment in this browser. No GoEast account needed. Applicable tax is shown at checkout.</p>
            <form action={BACKUP_KIT_PATH+"/start"} method="post"><button type="submit" className="mt-3 inline-flex min-h-11 w-fit max-w-full items-center justify-center rounded-lg bg-[#155548] px-4 py-3 text-sm font-bold text-white hover:bg-[#12352e] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]">Buy complete PDF · US$5.99</button></form>
            <p className="mt-3 text-xs">Already paid? <a href="https://creem.io/portal/login" className="font-semibold underline" target="_blank" rel="noopener noreferrer">Access your Creem order</a> with your purchase email, or <Link href="/contact" className="font-semibold underline">contact GoEast</Link>. Do not pay twice. <Link href="/terms#airport-rail-backup-kit" className="font-semibold underline">Terms &amp; refunds</Link>.</p>
          </> : testCheckout ? <>
            <p className="mt-1">Preview only: test the sandbox checkout for the full PDF. No real payment. After verification, download the PDF directly here in the same browser.</p>
            <form action={BACKUP_KIT_PATH+"/start"} method="post"><button type="submit" className="mt-3 inline-flex min-h-11 items-center rounded-lg border-2 border-[#155548] px-4 py-2 text-sm font-bold text-[#155548] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]">Test checkout · US$5.99</button></form>
          </> : <p className="mt-1">Purchase is not yet available. Payment is not enabled.</p>}
        </div>
      </aside>
      <div className="space-y-5 lg:col-start-1 lg:row-start-1">
        <section className="rounded-2xl border border-sand bg-white p-5 sm:p-7">
          <h2 className="font-serif text-2xl font-bold text-ink">What is in the free sample?</h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#334e46]">
            <li><strong>Before you leave:</strong> save the exact airport, terminal, station, hotel address and your original booking channel.</li>
            <li><strong>When a connection fails:</strong> work back from your train boarding cutoff and check an alternative departure before changing other bookings.</li>
            <li><strong>Offline communication:</strong> keep short English–Chinese phrases and travel details to show airport, rail or hotel staff.</li>
          </ul>
          <figure className="mt-5">
            <a href={backupKitSamplePath("kit_page")} download aria-label="Download the free preview shown here" className="block rounded-xl border border-[#bfd3c7] bg-[#edf5ef] p-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]">
              <Image src="/images/backup-kit-sample-spread.jpg" alt="Preview of the China Airport & Rail Backup Kit: Shanghai transfer worksheet and bilingual phrase cards" width={940} height={680} unoptimized className="h-auto w-full rounded-lg"/>
            </a>
            <figcaption className="mt-2 text-xs leading-relaxed text-[#405b4b]">Two pages from the actual free sample. Click to save the three-page PDF; no sign-in required.</figcaption>
          </figure>
          <p className="mt-4 rounded-lg bg-[#edf5ef] p-3 text-sm leading-relaxed text-[#23493d]">The sample is a planning and communication reference. It does not check live seats, promise a transfer time or provide emergency assistance.</p>
        </section>
        <section className="rounded-2xl border border-[#bfd3c7] bg-[#edf5ef] p-5 sm:p-7">
          <p className="text-xs font-bold uppercase tracking-widest text-[#2c5950]">{live?"Complete offline travel kit":"Full edition preview · live checkout not open"}</p>
          <h2 className="mt-2 font-serif text-2xl font-bold text-[#12352e]">What the 17-page full kit includes</h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#334e46]">
            <li><strong>5 cities, 8 airports:</strong> airport and station identification checks for Shanghai, Beijing, Guangzhou, Chongqing and Chengdu.</li>
            <li><strong>3 worked examples:</strong> practical airport and railway connection decisions, with alternatives to verify when plans change.</li>
            <li><strong>8 show-screen cards:</strong> useful English–Chinese messages to show staff, including station and booking checks.</li>
            <li><strong>2 printable worksheets:</strong> a destination card and a time budget table to complete by hand before travelling.</li>
            <li><strong>Clickable PDF contents:</strong> tap any city or section in the table of contents; no internet required after download.</li>
          </ul>
          <p className="mt-4 text-sm text-[#334e46]"><strong>{live?"Price":"Proposed price"}: {BACKUP_KIT_PRICE} one-time.</strong> {live?"Download after payment; there is no subscription.":"Live checkout is not enabled; the three-page sample is free to save now."}</p>
        </section>
        <section className="rounded-2xl border border-sand bg-white p-5 sm:p-7">
          <h2 className="font-serif text-2xl font-bold text-ink">Airport-to-rail checklist for China</h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-[#334e46]">
            <li>Check the airport code and terminal shown on your flight, and the exact station printed on your train ticket. Shanghai Pudong and Hongqiao are different destinations.</li>
            <li>Account for immigration, baggage, walking, the actual transfer, security and station boarding cutoff, not just scheduled ride time.</li>
            <li>If you may miss the train, check your original booking channel and the applicable change rules. Availability and fees vary.</li>
            <li>Before cancelling a hotel, check the actual cancellation and late-arrival terms. Save a fallback route and the Chinese address.</li>
          </ol>
          <p className="mt-3 text-xs leading-relaxed text-[#405b4b]">Use the official <a className="font-semibold underline" href="https://www.12306.cn/en/faq.html?item=0">12306 English ticket help</a> and <a className="font-semibold underline" href="https://english.shanghai.gov.cn/en-Transportation/20241231/f66f14bbd4b549ab88e6f3aec375790c.html">Shanghai Airport Link Line guide</a> to confirm rules and routes. The site and PDF are independent travel resources, not official transport services.</p>
        </section>
        <section className="rounded-2xl border border-sand bg-cream p-5 sm:p-7">
          <h2 className="font-serif text-xl font-bold text-ink">Keep using the free guides</h2>
          <ul className="mt-3 space-y-2 text-sm font-semibold text-[#155548]">
            <li><Link className="underline underline-offset-4" href="/insights/china-high-speed-rail-12306-guide">China high-speed rail booking and missed connections</Link></li>
            <li><Link className="underline underline-offset-4" href="/china-arrival-guide">Airport arrival guides by city</Link></li>
            <li><Link className="underline underline-offset-4" href="/china-travel-guide">All China travel guides</Link></li>
          </ul>
        </section>
      </div>

    </div>
    <section className="mx-auto max-w-3xl px-4 pb-10 sm:px-6"><FAQ items={faqs} jsonLd={generateFAQJsonLd(faqs)}/></section>
  </>;
}
