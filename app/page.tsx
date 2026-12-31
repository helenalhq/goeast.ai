import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import ArrivalHomeHero from "@/components/ArrivalHomeHero";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import { ARRIVAL_HUB } from "@/lib/arrival-guides";
import { arrivalFiveCityVisible, arrivalPublicOrderingOpen } from "@/lib/arrival-orders-runtime";
import { generateFAQJsonLd } from "@/lib/faq-templates";
import { hotelPublicEntryOpen } from "@/lib/hotel-checkout.mjs";
import { itineraryLiveContext } from "@/lib/itinerary-preview/live-runtime";
import { itineraryLiveOrigin } from "@/lib/itinerary-preview/live-settings.mjs";
import { travelServices } from "@/lib/travel-service-discovery";
import { BACKUP_KIT_PATH, BACKUP_KIT_TITLE } from "@/lib/backup-kit";

const title = "China Travel Guide: Airports, Trains, Payment & Offline PDF | GoEast";
const description = "Free practical China travel guides for foreigners: airport transfers, 12306 trains, Alipay, eSIM and offline travel tools. Download a free airport and rail backup PDF sample.";

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description },
  twitter: { title, description },
  alternates: {
    canonical: "/",
    languages: { en: "https://www.goeast.ai/", "x-default": "https://www.goeast.ai/" },
  },
  ...(process.env.VERCEL_ENV === "preview" ? { robots: { index: false, follow: false, googleBot: { index: false, follow: false } } } : {}),
};

const cultureLinks = [
  ["/philosophers", "The 11 philosophers"],
  ["/sophies-journey", "Sophie’s Journey East"],
  ["/consult", "I Ching, Zi Wei & relationship readings"],
  ["/chinese-philosophy-guide", "Chinese philosophy guide"],
  ["/skills", "AI tools directory"],
  ["/relocation-to-china", "Moving to China"],
] as const;

const faqs = [
  {
    question: "What can I use for free?",
    answer: "The airport and travel guides, culture map and report examples are free to read without an account. Pay only if you choose a personalized service.",
    questionZh: "哪些内容可以免费使用？",
    answerZh: "机场指南、旅行攻略、文化地图和报告样例无需登录，均可免费查看。按需选择付费定制服务。",
  },
  {
    question: "Which report should I choose?",
    answer: "Choose the arrival report for your airport-to-hotel route, the hotel card if you’re choosing between two hotels, or an itinerary review if you want help checking the whole trip.",
    questionZh: "我该选哪种报告？",
    answerZh: "从机场去酒店，选到达报告；想比较两家酒店，选酒店决策卡；想检查整趟旅行是否安排得当，选行程改稿。",
  },
  {
    question: "Do I need to book anything before sending an itinerary?",
    answer: "No. A rough route is enough, even if nothing is booked. Submit it for free, then decide whether to pay for a review after we confirm what we can check.",
    questionZh: "提交行程前必须先预订吗？",
    answerZh: "不用。即使还没订机票和酒店，有初步路线就可以免费提交。我们确认能核查哪些安排后，再由你决定是否付费。",
  },
];

export default async function HomePage() {
  const host = (await headers()).get("host");
  const preview = process.env.VERCEL_ENV === "preview";
  const itineraryOpen = host === "www.goeast.ai" && Boolean(itineraryLiveContext(itineraryLiveOrigin)?.intakeOpen);
  const arrivalOpen = await arrivalPublicOrderingOpen(host);
  const hotelOpen = hotelPublicEntryOpen(host);
  const available = { arrival: arrivalOpen, hotel: hotelOpen, itinerary: itineraryOpen };
  const mainPages = [
    ["China travel guide", "/china-travel-guide"],
    ["Airport arrival guides", ARRIVAL_HUB],
    [BACKUP_KIT_TITLE, BACKUP_KIT_PATH],
    ["China Culture Map", "/china-culture-map"],
    ...travelServices.filter(service => available[service.id]).map(service => [service.title, service.href]),
    ["Chinese philosophers", "/philosophers"],
  ];

  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "WebSite", name: "GoEast.ai",
        url: "https://www.goeast.ai", description,
        hasPart: mainPages.map(([name, path]) => ({ "@type": "WebPage", name, url: "https://www.goeast.ai" + path })),
      }} />
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Organization", name: "GoEast.ai",
        url: "https://www.goeast.ai", logo: "https://www.goeast.ai/images/logo.png",
        sameAs: ["https://github.com/helenalhq/goeast.ai"],
      }} />

      <ArrivalHomeHero fiveCity={arrivalFiveCityVisible()} orderingClosed={!arrivalOpen} hotelOrderingOpen={hotelOpen} itineraryOrderingOpen={itineraryOpen} preview={preview} />

      <section aria-labelledby="home-culture-atlas" className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
        <Link href="/china-culture-map" className="group relative isolate block overflow-hidden rounded-2xl border border-[#c5b59c] bg-[#f3e6d2] p-5 text-[#1e3b32] transition-colors hover:bg-[#edddc4] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548] sm:p-7">
          <svg viewBox="0 0 400 180" fill="none" aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 hidden h-full w-auto text-[#5e8069] opacity-70 sm:block">
            <circle cx="302" cy="58" r="32" fill="#ba6b50" opacity=".35"/>
            <path d="M8 140 105 83l47 28 60-59 69 58 39-23 76 48M92 146l25-21 27 11 28-17 29 15m-37 15 39-19 41 17 52-30 54 28m-244 19 87-7 31 6 81-7m-83 13 78-1 40-5" stroke="currentColor" strokeWidth="1.4"/>
            <path d="M233 131q49-42 96 0m-87-1q39-26 78 0m-84-7v-8m94 8v-8m-73-3v-9m50 9v-9" stroke="#314e41" strokeWidth="2"/>
          </svg>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-[#91452f]">Free culture map · Five cities</p>
          <h2 id="home-culture-atlas" className="mt-1 max-w-lg font-serif text-2xl font-bold sm:text-3xl">Find the Fish-Knowing Bridge at the Summer Palace</h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#40544a]">Find out how a debate in the Zhuangzi inspired the bridge’s name, then fit the stop into your visit.</p>
          <span className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#1e3b32] px-4 py-2 text-sm font-semibold text-[#fff5e5] group-hover:bg-[#315747]">Open the culture map <span aria-hidden="true">→</span></span>
        </Link>
      </section>

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <FAQ items={faqs} jsonLd={generateFAQJsonLd(faqs)} />
        <section id="journey" aria-labelledby="home-culture-library" className="mt-7 scroll-mt-20 border-t border-sand pt-5 pb-8">
          <h2 id="home-culture-library" className="font-serif text-lg font-bold text-ink">More to explore</h2>
          <ul className="mt-1 flex flex-wrap gap-x-5">
            {cultureLinks.map(([href, label]) => <li key={href}><Link href={href} className="inline-flex min-h-11 items-center rounded text-sm font-medium text-[#405b4b] underline underline-offset-4 hover:text-[#155548] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#155548]">{label}</Link></li>)}
          </ul>
        </section>
      </div>
    </>
  );
}
