import { itineraryLiveContext } from "@/lib/itinerary-preview/live-runtime";
import { ITINERARY_EXAMPLE, ITINERARY_PATH } from "@/lib/itinerary-preview/discovery";
import { itineraryLiveOrigin } from "@/lib/itinerary-preview/live-settings.mjs";
import { ARRIVAL_HUB, SHANGHAI_SAMPLE } from "@/lib/arrival-guides";
import { arrivalFiveCityVisible, arrivalPublicOrderingOpen } from "@/lib/arrival-orders-runtime";
import { hotelPublicEntryOpen } from "@/lib/hotel-checkout.mjs";
import { headers } from "next/headers";
import ArrivalHomeHero from "@/components/ArrivalHomeHero";
import Link from "next/link";
import SkillCard from "@/components/SkillCard";
import JourneyTimeline from "@/components/JourneyTimeline";
import PhilosopherCard from "@/components/PhilosopherCard";
import OracleCta from "@/components/OracleCta";
import JsonLd from "@/components/JsonLd";
import CitationSnippet from "@/components/CitationSnippet";
import FAQ from "@/components/FAQ";
import { getFeaturedSkills, getAllSkills, getSkillsByCategory } from "@/lib/skills";
import { getAllJourneys } from "@/lib/journeys";
import { getAllInsights } from "@/lib/insights";
import { generateFAQs, generateFAQJsonLd } from "@/lib/faq-templates";
import { CATEGORIES, type Category } from "@/lib/types";
import { getAllStars, getAllPalaces } from "@/lib/ziwei-data";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "China Travel Planning: Airports, Hotels & Itineraries | GoEast",
  description:
    "Plan a China trip with free airport and rail guides, hotel comparisons and itinerary examples. Get a personalized report when you need help before booking.",
  openGraph: {
    title: "China Travel Planning: Airports, Hotels & Itineraries | GoEast",
    description:
      "Free China arrival, hotel and rail examples to help plan a trip. See personalized reports and reviews before you book.",
  },
  alternates: {
    canonical: "/",
    languages: {
      en: "https://www.goeast.ai/",
      "x-default": "https://www.goeast.ai/",
    },
  },
};

/* ── SVG icons for skill categories ── */
function CategoryIcon({ id }: { id: string }) {
  const common = {
    viewBox: "0 0 24 24",
    style: { width: 22, height: 22, stroke: "#2c1810", strokeWidth: 1.5, fill: "none" },
  };
  switch (id) {
    case "travel":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 3v18M3 12h18" />
          <path d="M12 3l-3 3M12 3l3 3" />
        </svg>
      );
    case "medical":
      return (
        <svg {...common}>
          <path d="M12 2v20M2 12h20" />
        </svg>
      );
    case "shopping":
      return (
        <svg {...common}>
          <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" />
          <path d="M3 6h18" />
          <path d="M16 10a4 4 0 01-8 0" />
        </svg>
      );
    case "accommodation":
      return (
        <svg {...common}>
          <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
          <polyline points="9,22 9,12 15,12 15,22" />
        </svg>
      );
    default:
      return null;
  }
}

/* ── 64 hexagram data (binary arrays) ── */
const HEXAGRAMS = [
  [1,1,1,1,1,1],[0,0,0,0,0,0],[1,0,0,0,1,0],[0,1,1,1,0,1],
  [1,1,1,0,0,0],[0,0,0,1,1,1],[1,0,1,0,1,0],[0,1,0,1,0,1],
  [1,1,0,0,1,1],[0,0,1,1,0,0],[1,0,0,1,1,0],[0,1,1,0,0,1],
  [1,1,1,1,0,0],[0,0,1,1,1,1],[1,0,1,1,0,0],[0,0,1,0,1,1],
  [1,1,0,1,0,0],[0,0,1,0,1,1],[1,0,0,0,0,1],[1,0,0,0,0,1],
  [0,1,1,1,1,0],[1,1,0,0,0,1],[1,0,0,0,1,1],[1,1,0,1,1,1],
  [1,1,1,1,0,1],[1,0,1,0,0,1],[1,0,0,1,0,1],[0,1,0,1,1,0],
  [0,1,1,0,1,0],[0,0,1,1,0,1],[1,0,1,1,1,0],[0,1,1,1,0,0],
  [1,1,1,0,1,0],[0,1,0,1,1,1],[1,0,0,1,0,0],[0,0,1,0,0,1],
  [1,1,0,1,0,1],[1,0,1,0,1,1],[0,1,1,1,1,0],[1,1,1,0,0,1],
  [1,0,0,1,1,1],[1,1,1,1,1,0],[0,1,1,0,0,0],[0,0,0,1,1,0],
  [1,0,1,0,0,0],[0,0,0,1,0,1],[1,1,0,0,0,0],[0,0,0,0,1,1],
  [1,0,0,1,0,0],[0,0,1,0,0,1],[0,1,0,0,1,0],[0,1,0,0,1,0],
  [1,0,1,1,0,1],[1,0,1,1,0,1],[0,0,1,1,1,0],[0,1,1,1,0,0],
  [1,1,0,0,1,0],[0,1,0,0,1,1],[1,0,0,1,1,0],[0,1,1,0,0,1],
  [1,1,0,1,1,0],[0,1,1,0,1,1],[1,0,1,0,1,0],[0,1,0,1,0,1],
];

function Hexagram({ lines }: { lines: number[] }) {
  return (
    <div
      style={{
        aspectRatio: 1,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        gap: 3,
        padding: 4,
      }}
    >
      {lines.map((line, i) => (
        <div
          key={i}
          style={{
            height: 2,
            borderRadius: 1,
            background: line === 1 ? "#2c1810" : "transparent",
            position: "relative",
          }}
        >
          {line === 0 && (
            <>
              <div
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: "40%",
                  height: 2,
                  background: "#2c1810",
                  borderRadius: 1,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  right: 0,
                  top: 0,
                  width: "40%",
                  height: 2,
                  background: "#2c1810",
                  borderRadius: 1,
                }}
              />
            </>
          )}
        </div>
      ))}
    </div>
  );
}

export default async function HomePage() {
  const host=(await headers()).get("host");
  const itineraryOpen=host==="www.goeast.ai"&&Boolean(itineraryLiveContext(itineraryLiveOrigin)?.intakeOpen);
  const orderingOpen=await arrivalPublicOrderingOpen(host);
  const journeys = getAllJourneys();
  const featured = getFeaturedSkills();
  const totalSkills = getAllSkills().length;
  const insights = getAllInsights();
  const stars = getAllStars().slice(0, 7);
  const palaces = getAllPalaces().slice(0, 6);
  const growthGuideSlugs = [
    "alipay-vs-wechat-pay-foreigner",
    "top-10-apps-for-china-travel",
    "wechat-pay-foreigner",
    "china-vpn-travel-guide",
    "china-esim-foreigner-guide",
    "didi-english-guide-china",
    "china-hospital-foreigner-guide",
    "best-translation-apps-china-travel",
    "best-time-to-visit-china",
    "google-maps-in-china-alternatives",
    "china-food-delivery-foreigner-guide",
  ];
  const growthGuides = growthGuideSlugs
    .map((slug) => insights.find((item) => item.slug === slug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "GoEast.ai",
          url: "https://www.goeast.ai",
          description:
            "Free China airport arrival guides, personalized airport-to-hotel reports, and Chinese philosophy, I Ching and Zi Wei tools.",
          hasPart: [
            { "@type": "WebPage", name: "China Airport Arrival Guides", url: "https://www.goeast.ai" + ARRIVAL_HUB },
            { "@type": "WebPage", name: arrivalFiveCityVisible() ? "China Arrival Check" : "Shanghai Arrival Check", url: "https://www.goeast.ai" + SHANGHAI_SAMPLE },
            { "@type": "WebPage", name: "Chinese Philosophers", url: "https://www.goeast.ai/philosophers" },
            { "@type": "WebPage", name: "I Ching — Book of Changes", url: "https://www.goeast.ai/iching" },
            { "@type": "WebPage", name: "Philosophy Glossary", url: "https://www.goeast.ai/glossary" },
            { "@type": "WebPage", name: "Philosophical Insights", url: "https://www.goeast.ai/insights" },
            { "@type": "WebPage", name: "AI Skills Directory", url: "https://www.goeast.ai/skills" },
          ],
          potentialAction: {
            "@type": "SearchAction",
            target: {
              "@type": "EntryPoint",
              urlTemplate: "https://www.goeast.ai/api/skills?q={search_term_string}",
            },
            "query-input": "required name=search_term_string",
          },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Organization",
          name: "GoEast.ai",
          url: "https://www.goeast.ai",
          logo: "https://www.goeast.ai/images/logo.png",
          sameAs: ["https://github.com/helenalhq/goeast.ai"],
        }}
      />
      <ArrivalHomeHero fiveCity={arrivalFiveCityVisible()} orderingClosed={!orderingOpen} hotelOrderingOpen={hotelPublicEntryOpen(host)} />
      {itineraryOpen&&<section aria-labelledby="home-itinerary-title" className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-5 sm:px-5">
          <div>
            <h2 id="home-itinerary-title" className="font-serif text-lg font-bold text-ink">Already have a China itinerary?</h2>
            <p className="mt-1 text-sm text-warm">Get your route revised around booked flights, real transfers, and what to book next. US$19.90 per trip.</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href={ITINERARY_PATH} className="inline-flex min-h-11 items-center rounded-lg bg-teal-800 px-4 text-sm font-semibold text-white hover:bg-teal-900">Review my itinerary <span aria-hidden="true" className="ml-2">→</span></Link>
            <Link href={ITINERARY_EXAMPLE} className="inline-flex min-h-11 items-center rounded-lg px-1 text-sm font-semibold text-teal-950 underline underline-offset-4">See an itinerary example</Link>
          </div>
        </div>
      </section>}
      <section aria-labelledby="home-readings-title" className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand bg-white px-4 py-4 sm:px-5">
          <div>
            <h2 id="home-readings-title" className="font-serif text-lg font-bold text-ink">I Ching, Zi Wei &amp; Relationship Readings</h2>
            <p className="mt-1 text-sm text-warm">Explore Chinese philosophy or start a free reading.</p>
          </div>
          <Link href="/consult" className="inline-flex min-h-11 items-center rounded-lg border border-sand px-3 text-sm font-semibold text-ink hover:bg-cream">
            Explore readings <span aria-hidden="true" className="ml-2">→</span>
          </Link>
        </div>
      </section>

      {/* CitationSnippet */}
      <section className="max-w-3xl mx-auto px-4 pt-8">
        <CitationSnippet text="GoEast.ai offers China airport arrival guides, personalized airport-to-hotel reports, and Chinese philosophy tools including I Ching and Zi Wei readings." />
      </section>

      {/* Hub page shortcuts for broad search intent */}
      <section className="max-w-5xl mx-auto px-4 pt-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/china-travel-guide"
            className="rounded-lg border border-sand bg-white p-5 hover:border-warm/40 transition-colors group"
          >
            <h2 className="font-serif text-lg font-bold text-ink group-hover:text-china-red transition-colors mb-1">
              China Travel Guide
            </h2>
            <p className="text-xs text-warm mb-1">外国人在中国旅行指南</p>
            <p className="text-sm text-warm/80">
              Payments, transport, hospitals, eSIM, and translation — everything you need before you arrive.
            </p>
          </Link>
          <Link
            href="/chinese-philosophy-guide"
            className="rounded-lg border border-sand bg-white p-5 hover:border-warm/40 transition-colors group"
          >
            <h2 className="font-serif text-lg font-bold text-ink group-hover:text-china-red transition-colors mb-1">
              Chinese Philosophy Guide
            </h2>
            <p className="text-xs text-warm mb-1">中国哲学指南</p>
            <p className="text-sm text-warm/80">
              Confucius, Laozi, Sunzi, Yin Yang, Wu Wei, and how ancient wisdom applies to modern life.
            </p>
          </Link>
          <Link
            href="/relocation-to-china"
            className="rounded-lg border border-sand bg-white p-5 hover:border-warm/40 transition-colors group"
          >
            <h2 className="font-serif text-lg font-bold text-ink group-hover:text-china-red transition-colors mb-1">
              Relocation to China
            </h2>
            <p className="text-xs text-warm mb-1">移居中国指南</p>
            <p className="text-sm text-warm/80">
              Visa, housing, bank account, healthcare, and first-30-day setup for moving to China.
            </p>
          </Link>
        </div>
      </section>

      {/* Daily I Ching banner + consultation entry */}
      <section className="max-w-5xl mx-auto px-4 pt-6 grid sm:grid-cols-2 gap-4">
        <Link
          href="/daily-iching"
          className="block rounded-lg border border-sand bg-gradient-to-r from-cream/60 to-white p-5 hover:border-warm/40 transition-colors group"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-warm/60 mb-1 tracking-wide uppercase">New · 每日一卦</p>
              <h2 className="font-serif text-lg font-bold text-ink group-hover:text-china-red transition-colors mb-1">
                Daily I Ching Reading
              </h2>
              <p className="text-sm text-warm/80">
                Today&apos;s hexagram from the Book of Changes — a daily moment of ancient wisdom.
              </p>
            </div>
            <span className="text-2xl text-warm/40 group-hover:text-china-red transition-colors flex-shrink-0">☰</span>
          </div>
        </Link>
        <Link
          href="/consult/iching"
          className="block rounded-lg border border-sand bg-gradient-to-r from-cream/60 to-white p-5 hover:border-warm/40 transition-colors group"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-warm/60 mb-1 tracking-wide uppercase">Consult · 易经咨询</p>
              <h2 className="font-serif text-lg font-bold text-ink group-hover:text-china-red transition-colors mb-1">
                I Ching Reading Online
              </h2>
              <p className="text-sm text-warm/80">
                Bring a real question, cast the coins, and keep a private record of your next step.
              </p>
            </div>
            <span className="text-2xl text-warm/40 group-hover:text-china-red transition-colors flex-shrink-0">☵</span>
          </div>
        </Link>
      </section>

      {/* Practical Guides cluster for traffic distribution */}
      {growthGuides.length > 0 && (
        <section className="max-w-5xl mx-auto px-4 pt-8 pb-8">
          <div className="rounded-lg border border-sand bg-white p-6">
            <h2 className="font-serif text-xl font-bold text-ink mb-2">Practical China Guides</h2>
            <p className="text-sm text-warm mb-5">
              High-intent guides for payments, transport, hospital visits, and essential setup in China.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {growthGuides.map((guide) => (
                <Link
                  key={guide.slug}
                  href={`/insights/${guide.slug}`}
                  className="rounded-md border border-sand px-4 py-3 hover:border-warm/40 transition-colors"
                >
                  <p className="text-sm font-medium text-ink hover:text-china-red transition-colors">
                    {guide.title}
                  </p>
                  {guide.title_zh && <p className="text-xs text-warm mt-1">{guide.title_zh}</p>}
                </Link>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link
                href="/insights"
                className="text-sm font-medium text-china-red hover:text-china-red/80 transition-colors"
              >
                View all practical guides →
              </Link>
              <a
                href="https://www.chinamed.cc"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-warm hover:text-ink transition-colors"
              >
                Need a specific hospital in China? Visit ChinaMed Select →
              </a>
            </div>
          </div>
        </section>
      )}

      {/* Philosophy in Practice — cross-cluster internal links */}
      <section className="max-w-5xl mx-auto px-4 pb-8">
        <div className="rounded-lg border border-sand bg-white p-6">
          <h2 className="font-serif text-xl font-bold text-ink mb-2">Chinese Philosophy in Practice</h2>
          <p className="text-sm text-warm mb-5">
            Ancient ideas applied to modern decisions, leadership, creativity, and daily life.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { slug: "wu-wei-philosophy", label: "Wu Wei: Effortless Action" },
              { slug: "yin-yang-explained", label: "Yin Yang Explained" },
              { slug: "taoism-vs-confucianism", label: "Taoism vs Confucianism" },
              { slug: "iching-decision-making", label: "I Ching for Entrepreneurs" },
              { slug: "chinese-horoscope-vs-western-astrology", label: "Chinese vs Western Astrology" },
              { slug: "dao-of-design", label: "The Dao of Design" },
              { slug: "wuwei-hustle-culture", label: "Wuwei vs. Hustle Culture" },
              { slug: "sunzi-strategy-ai", label: "Sunzi, Strategy & AI" },
            ].map((item) => (
              <Link
                key={item.slug}
                href={`/insights/${item.slug}`}
                className="rounded-md border border-sand px-4 py-3 hover:border-warm/40 transition-colors"
              >
                <p className="text-sm font-medium text-ink hover:text-china-red transition-colors">
                  {item.label}
                </p>
              </Link>
            ))}
          </div>
          <div className="mt-4">
            <Link
              href="/insights"
              className="text-sm font-medium text-china-red hover:text-china-red/80 transition-colors"
            >
              View all philosophy insights →
            </Link>
          </div>
        </div>
      </section>

      <section className="max-w-5xl mx-auto px-4 pb-8">
        <div className="rounded-lg border border-sand bg-cream/50 p-6">
          <h2 className="font-serif text-xl font-bold text-ink mb-2">Start With Your Use Case</h2>
          <p className="text-sm text-warm mb-5">
            Choose a topic and jump straight into the guide.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Link
              href="/insights/alipay-vs-wechat-pay-foreigner"
              className="rounded-md border border-sand bg-white px-4 py-3 text-sm text-ink hover:text-china-red transition-colors"
            >
              Mobile payments in China
            </Link>
            <Link
              href="/insights/didi-english-guide-china"
              className="rounded-md border border-sand bg-white px-4 py-3 text-sm text-ink hover:text-china-red transition-colors"
            >
              Transport without Chinese
            </Link>
            <Link
              href="/insights/china-hospital-foreigner-guide"
              className="rounded-md border border-sand bg-white px-4 py-3 text-sm text-ink hover:text-china-red transition-colors"
            >
              Hospital and medical workflow
            </Link>
            <Link
              href="/insights/china-high-speed-rail-12306-guide"
              className="rounded-md border border-sand bg-white px-4 py-3 text-sm text-ink hover:text-china-red transition-colors"
            >
              High-speed rail booking
            </Link>
            <Link
              href="/insights/best-translation-apps-china-travel"
              className="rounded-md border border-sand bg-white px-4 py-3 text-sm text-ink hover:text-china-red transition-colors"
            >
              Translation app stack
            </Link>
            <Link
              href="/insights/china-esim-foreigner-guide"
              className="rounded-md border border-sand bg-white px-4 py-3 text-sm text-ink hover:text-china-red transition-colors"
            >
              eSIM and connectivity setup
            </Link>
          </div>
        </div>
      </section>

      {/* Culture Map: an editorial bridge from travel planning to the thinkers */}
      <section aria-labelledby="home-culture-atlas" className="mx-auto max-w-5xl px-4 pb-4">
        <Link href="/china-culture-map" className="group grid gap-5 rounded-2xl border border-[#c5b59c] bg-[#f3e6d2] p-5 text-[#1e3b32] transition-colors hover:bg-[#edddc4] focus-visible:outline focus-visible:outline-offset-4 sm:grid-cols-[1fr_auto] sm:items-center sm:p-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#91452f]">GoEast field guide · Free</p>
            <h2 id="home-culture-atlas" className="mt-1 font-serif text-2xl sm:text-3xl">China through its thinkers</h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#40544a]">See a different side of the Summer Palace, Shanghai Museum and three more cities. Choose a stop and find out what to look for.</p>
          </div>
          <span className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-lg bg-[#1e3b32] px-4 py-2 text-sm font-semibold text-[#fff5e5] group-hover:bg-[#315747]">Open the culture map <span aria-hidden="true">→</span></span>
        </Link>
      </section>

      {/* Journey Timeline */}
      <section id="journey" className="max-w-4xl mx-auto px-4 py-16">
        <h2 className="font-serif text-2xl font-bold text-ink mb-2">The Journey</h2>
        <p className="text-warm mb-10">
          Follow Sophie&apos;s path from the Silk Road through China&apos;s heartland
          <br />
          <span className="text-sm text-warm/70">追溯苏菲从丝绸之路到中原大地的旅途</span>
        </p>
        <JourneyTimeline journeys={journeys} />
      </section>

      {/* Philosopher Encounters */}
      <section className="max-w-6xl mx-auto px-4 py-16 border-t border-sand">
        <h2 className="font-serif text-2xl font-bold text-ink mb-2">The Philosophers</h2>
        <p className="text-warm mb-8">
          Eleven thinkers across three thousand years of Chinese thought
          <br />
          <span className="text-sm text-warm/70">横跨三千年的十一位思想家</span>
        </p>
        <Link href="/china-culture-map" className="mb-6 flex w-fit min-h-11 items-center rounded-lg border border-[#cbbba4] bg-[#f4e9d8] px-4 py-2 text-sm font-bold text-[#26473d] hover:bg-[#efe0cb]">
          See where these thinkers fit your trip →
        </Link>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {journeys
            .filter((j) => j.philosopher)
            .map((journey) => (
              <PhilosopherCard key={journey.slug} journey={journey} />
            ))}
        </div>
        <div className="text-center mt-8">
          <Link
            href="/philosophers"
            className="text-china-red hover:text-china-red/80 text-sm font-medium transition-colors"
          >
            Explore all philosophers →
          </Link>
        </div>
      </section>

      {/* I Ching Entry — split layout with hexagram decoration */}
      <section className="max-w-5xl mx-auto px-4 py-16 border-t border-sand">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          {/* Left: 64 hexagrams grid decoration */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(8, minmax(0, 1fr))",
              gap: 6,
              opacity: 0.18,
            }}
          >
            {HEXAGRAMS.map((hex, i) => (
              <Hexagram key={i} lines={hex} />
            ))}
          </div>

          {/* Right: content */}
          <div>
            <h2 className="font-serif text-2xl font-bold text-ink mb-3">I Ching · 易经</h2>
            <p className="text-warm mb-7 text-base leading-relaxed">
              The Book of Changes — 3,000 years of wisdom encoded in 64 hexagrams.
              <br />
              Consult AI Oracles modeled after ancient thinkers.
            </p>
            <Link
              href="/iching"
              className="inline-block px-7 py-3 bg-china-red text-white font-medium text-sm rounded-sm hover:bg-china-red/90 transition-colors no-underline"
            >
              Explore the I Ching →
            </Link>
          </div>
        </div>
      </section>

      {/* Zi Wei Dou Shu Entry */}
      <section className="max-w-5xl mx-auto px-4 py-16 border-t border-sand">
        <div className="text-center mb-8">
          <p className="text-sm text-warm/60 mb-2 tracking-wide uppercase">Purple Star Astrology · 紫微斗数</p>
          <h2 className="font-serif text-2xl font-bold text-ink mb-3">Zi Wei Dou Shu · 紫微斗数</h2>
          <p className="text-warm max-w-2xl mx-auto">
            Map your destiny through 14 major stars across 12 life palaces. The most sophisticated system of Chinese astrology, now with AI interpretation.
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-8 mb-8">
          <div>
            <h3 className="text-sm font-semibold text-ink mb-3 uppercase tracking-wide">The 14 Major Stars · 十四主星</h3>
            <div className="flex flex-wrap gap-2">
              {stars.map((star) => (
                <Link
                  key={star.slug}
                  href={`/ziwei/stars/${star.slug}`}
                  className="text-sm px-3 py-1.5 rounded-full bg-cream border border-sand text-warm hover:text-china-red hover:border-china-red/30 transition-colors"
                >
                  {star.name_en.split(" (")[0]} · {star.name_zh}
                </Link>
              ))}
              <Link href="/ziwei/stars" className="text-sm px-3 py-1.5 rounded-full text-china-red hover:underline">
                View all 14 →
              </Link>
            </div>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink mb-3 uppercase tracking-wide">The 12 Life Palaces · 十二宫位</h3>
            <div className="flex flex-wrap gap-2">
              {palaces.map((palace) => (
                <Link
                  key={palace.slug}
                  href={`/ziwei/palaces/${palace.slug}`}
                  className="text-sm px-3 py-1.5 rounded-full bg-cream border border-sand text-warm hover:text-china-red hover:border-china-red/30 transition-colors"
                >
                  {palace.name_en} · {palace.name_zh}
                </Link>
              ))}
              <Link href="/ziwei/palaces" className="text-sm px-3 py-1.5 rounded-full text-china-red hover:underline">
                View all 12 →
              </Link>
            </div>
          </div>
        </div>
        <div className="text-center flex gap-3 justify-center">
          <Link
            href="/ziwei"
            className="inline-block px-7 py-3 bg-china-red text-white font-medium text-sm rounded-sm hover:bg-china-red/90 transition-colors no-underline"
          >
            Generate Your Chart →
          </Link>
          <Link
            href="/ziwei/combinations"
            className="inline-block px-7 py-3 bg-ink text-white font-medium text-sm rounded-sm hover:bg-ink/90 transition-colors no-underline"
          >
            Dual-Star Combinations →
          </Link>
        </div>
      </section>

      {/* Glossary + Insights Entry — with background characters */}
      <section className="max-w-4xl mx-auto px-4 py-16 border-t border-sand text-center relative overflow-hidden">
        {/* Background decoration: large Chinese characters */}
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            display: "flex",
            gap: "clamp(40px, 10vw, 120px)",
            pointerEvents: "none",
            zIndex: 0,
          }}
        >
          <span
            className="font-serif"
            style={{
              fontSize: "clamp(80px, 15vw, 180px)",
              fontWeight: 900,
              color: "#2c1810",
              opacity: 0.06,
              lineHeight: 1,
            }}
          >
            仁
          </span>
          <span
            className="font-serif"
            style={{
              fontSize: "clamp(80px, 15vw, 180px)",
              fontWeight: 900,
              color: "#2c1810",
              opacity: 0.06,
              lineHeight: 1,
            }}
          >
            道
          </span>
          <span
            className="font-serif"
            style={{
              fontSize: "clamp(80px, 15vw, 180px)",
              fontWeight: 900,
              color: "#2c1810",
              opacity: 0.06,
              lineHeight: 1,
            }}
          >
            阴阳
          </span>
        </div>

        {/* Foreground content */}
        <div style={{ position: "relative", zIndex: 1 }}>
          <h2 className="font-serif text-2xl font-bold text-ink mb-2">Learn Deeper · 深入探索</h2>
          <p className="text-warm mb-6 max-w-md mx-auto">
            Key concepts explained in our Glossary, and philosophical essays in our Insights section.
          </p>
          <div className="flex gap-3 justify-center flex-wrap">
            <Link
              href="/glossary"
              className="inline-block px-7 py-3 bg-ink text-white font-medium text-sm rounded-sm hover:bg-ink/90 transition-colors no-underline"
            >
              Glossary →
            </Link>
            <Link
              href="/insights"
              className="inline-block px-7 py-3 bg-gold text-white font-medium text-sm rounded-sm hover:bg-gold/90 transition-colors no-underline"
            >
              Insights →
            </Link>
          </div>
        </div>
      </section>

      {/* Oracle Subscription CTA */}
      <OracleCta />

      {/* Skills — condensed section */}
      <section className="max-w-6xl mx-auto px-4 py-12 border-t border-sand">
        <div className="text-center mb-8">
          <h2 className="font-serif text-2xl font-bold text-ink mb-2">Skills for the Road</h2>
          <p className="text-sm text-warm">
            Practical AI skills for navigating life in China
          </p>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {CATEGORIES.map((cat) => {
            const count = getSkillsByCategory(cat.id as Category).length;
            return (
              <Link
                key={cat.id}
                href={`/categories/${cat.id}`}
                className="bg-cream/60 rounded-sm p-6 text-center hover:shadow-md transition-shadow group no-underline"
              >
                {/* SVG icon container */}
                <div
                  style={{
                    width: 44,
                    height: 44,
                    margin: "0 auto 12px",
                    borderRadius: 4,
                    background: "#fff",
                    border: "1px solid rgba(224,213,197,0.5)",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <CategoryIcon id={cat.id} />
                </div>
                <div className="font-serif font-semibold text-ink text-sm group-hover:text-china-red transition-colors">
                  {cat.name}
                </div>
                <div className="font-mono text-xs text-warm/50 mt-1">{count} skills</div>
              </Link>
            );
          })}
        </div>
        {featured.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
            {featured.map((skill) => (
              <SkillCard key={skill.slug} skill={skill} />
            ))}
          </div>
        )}
        <div className="text-center">
          <Link
            href="/skills"
            className="text-china-red hover:text-china-red/80 text-sm font-medium transition-colors"
          >
            Browse all {totalSkills} skills →
          </Link>
        </div>
      </section>

      {/* FAQ */}
      {(() => {
        const faqs = generateFAQs({ type: "homepage", totalSkills, totalJourneys: journeys.length });
        return (
          <section className="max-w-3xl mx-auto px-4 pb-16">
            <FAQ items={faqs} jsonLd={generateFAQJsonLd(faqs)} />
          </section>
        );
      })()}
    </>
  );
}
