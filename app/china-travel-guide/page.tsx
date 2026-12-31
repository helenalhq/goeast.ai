import { headers } from "next/headers";
import { hotelPublicEntryOpen } from "@/lib/hotel-checkout.mjs";
import { itineraryDiscoveryOpen } from "@/lib/itinerary-preview/discovery";
import TravelServiceChoices from "@/components/TravelServiceChoices";
import { HOTEL_SAMPLE_PATH } from "@/lib/travel-service-discovery";
import { cityArrivalPath } from "@/lib/arrival-guides";
import ArrivalGuideFeature from "@/components/ArrivalGuideFeature";
import BackupKitFeature from "@/components/BackupKitFeature";
import { travelSocial } from "@/lib/travel-social";
import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import FAQ from "@/components/FAQ";
import { generateFAQs, generateFAQJsonLd } from "@/lib/faq-templates";

export const metadata: Metadata = {
  title: "China Travel Guide for First-Time Visitors | GoEast",
  description:
    "Plan your first China trip: airport transfers, high-speed rail, choosing a hotel, Alipay and eSIM. See worked examples before deciding what to book.",
  alternates: {
    canonical: "/china-travel-guide",
    languages: {
      en: "https://www.goeast.ai/china-travel-guide",
      "x-default": "https://www.goeast.ai/china-travel-guide",
    },
  },
  ...travelSocial("/china-travel-guide", "China Travel Guide for First-Time Visitors | GoEast",
    "Plan your first China trip: airport transfers, high-speed rail, choosing a hotel, Alipay and eSIM."),
};

const clusters = [
  {
    title: "Payments & Money",
    titleZh: "支付与货币",
    description: "Set up mobile payments before you need them.",
    links: [
      { href: "/insights/alipay-vs-wechat-pay-foreigner", label: "Alipay vs WeChat Pay for foreigners" },
      { href: "/insights/wechat-pay-foreigner", label: "How to set up WeChat Pay" },
      { href: "/skills/china-payment-setup", label: "China Payment Setup Skill" },
    ],
  },
  {
    title: "Transport & Connectivity",
    titleZh: "交通与网络",
    description: "Move between cities and stay online.",
    links: [
      { href: "/china-arrival-guide/shanghai", label: "Shanghai Pudong Airport to hotel, including late arrivals" },
      { href: "/insights/china-high-speed-rail-12306-guide", label: "High-speed rail booking (12306)" },
      { href: "/insights/didi-english-guide-china", label: "How to use DiDi without Chinese" },
      { href: "/insights/china-esim-foreigner-guide", label: "China eSIM setup and backup" },
      { href: "/insights/google-maps-in-china-alternatives", label: "Navigation apps that work in China" },
    ],
  },
  {
    title: "Travel Essentials",
    titleZh: "旅行准备",
    description: "Get your phone, trip dates and daily essentials sorted.",
    links: [
      { href: "/insights/top-10-apps-for-china-travel", label: "Travel apps to install before leaving" },
      { href: "/insights/china-vpn-travel-guide", label: "Connectivity and VPN travel guide" },
      { href: "/insights/best-time-to-visit-china", label: "When to visit China" },
      { href: "/insights/china-food-delivery-foreigner-guide", label: "How to order food delivery in China" },
    ],
  },
  {
    title: "Health & Communication",
    titleZh: "健康与沟通",
    description: "Prepare for hospital visits and language barriers.",
    links: [
      { href: "/insights/china-hospital-foreigner-guide", label: "Hospital navigation for foreigners" },
      { href: "/insights/best-translation-apps-china-travel", label: "Best translation apps for China" },
      { href: "/skills/hospital-recommendation-report", label: "Hospital Recommendation Report" },
    ],
  },
];

export default async function ChinaTravelGuidePage() {
  const host = (await headers()).get("host");
  const available = { arrival: host === "www.goeast.ai" && process.env.VERCEL_ENV === "production", hotel: hotelPublicEntryOpen(host), itinerary: host === "www.goeast.ai" && itineraryDiscoveryOpen() };
  const faqs = generateFAQs({ type: "china_travel_guide" });

  return (
    <main>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "China Travel Guide for Foreigners",
          description:
            "Practical China travel guide covering payments, transport, hospitals, eSIM, and translation for foreigners.",
          url: "https://www.goeast.ai/china-travel-guide",
          mainEntity: {
            "@type": "ItemList",
            itemListElement: clusters.flatMap(cluster => cluster.links).map((link, index) => ({
              "@type": "ListItem", position: index + 1, name: link.label,
              url: "https://www.goeast.ai" + link.href,
            })),
          },
        }}
      />

      {/* Hero */}
      <section className="bg-cream py-16 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-ink mb-3">
            China Travel Guide for Foreigners
          </h1>
          <p className="text-xl text-warm">外国人在中国旅行指南</p>
          <p className="text-base text-warm/70 mt-4 max-w-2xl mx-auto">
            Payments, transport, hospitals, eSIM, translation apps, and daily workflows — built for first-time visitors and long-stay expats.
          </p>
        </div>
      </section>

      <ArrivalGuideFeature />

      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <nav aria-labelledby="booking-answers" className="mb-8 rounded-xl border border-sand bg-white p-5">
          <h2 id="booking-answers" className="font-serif text-xl font-bold text-ink">Three questions to answer before you book</h2>
          <ul className="mt-2 space-y-2 text-sm text-teal-900">
            <li><Link className="underline underline-offset-4" href={cityArrivalPath("beijing") + "#pek-vs-pkx"}>Can I transfer between Beijing Capital (PEK) and Daxing (PKX)?</Link></li>
            <li><Link className="underline underline-offset-4" href={HOTEL_SAMPLE_PATH + "#where-to-stay"}>Should I stay in Xintiandi or near The Bund?</Link></li>
            <li><Link className="underline underline-offset-4" href="/insights/china-high-speed-rail-12306-guide#hangzhou-pudong-flight">Can I take a Hangzhou train on the morning of a Pudong flight?</Link></li>
          </ul>
        </nav>
      </div>

      <section className="mx-auto max-w-6xl px-4 sm:px-6 mb-5">
        <Link href="/china-culture-map" className="group flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#bfaa8c] bg-[#f4e9d8] px-5 py-4 text-[#223e34] hover:bg-[#efe0cb]">
          <span><small className="block font-mono font-bold tracking-widest uppercase text-[#8c4c37]">GoEast field guide</small>
          <strong className="block font-serif text-2xl">See more in the places you already picked</strong>
          <span className="text-sm">From Zhuangzi’s bridge in Beijing to the mountain temples near Chengdu.</span></span>
          <span className="font-bold text-sm underline underline-offset-4">Open the Culture Map →</span>
        </Link>
      </section>

      {/* Before-you-go checklist */}
      <section className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-white rounded-xl border border-sand p-6 md:p-8">
          <h2 className="font-serif text-2xl font-bold text-ink mb-4">Before You Arrive</h2>
          <ul className="space-y-3 text-ink/80">
            <li className="flex gap-3">
              <span className="text-china-red font-bold">1.</span>
              <span>Install and verify <strong>Alipay</strong> and <strong>WeChat Pay</strong> with your passport.</span>
            </li>
            <li className="flex gap-3">
              <span className="text-china-red font-bold">2.</span>
              <span>Buy a <strong>China eSIM</strong> or plan your local SIM strategy for day-one connectivity.</span>
            </li>
            <li className="flex gap-3">
              <span className="text-china-red font-bold">3.</span>
              <span>Download offline translation packs and save key phrases.</span>
            </li>
            <li className="flex gap-3">
              <span className="text-china-red font-bold">4.</span>
              <span>Save 2-3 hospital options and a bilingual symptom card.</span>
            </li>
            <li className="flex gap-3">
              <span className="text-china-red font-bold">5.</span>
              <span>Install <strong>DiDi</strong> and a reliable maps app (Baidu or Amap).</span>
            </li>
          </ul>
        </div>
      </section>

      {/* Topic clusters */}
      <section className="max-w-5xl mx-auto px-4 pb-12">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {clusters.map((cluster) => (
            <div key={cluster.title} className="bg-white rounded-xl border border-sand p-5">
              <h2 className="text-base font-semibold text-ink mb-1">{cluster.title}</h2>
              <p className="text-xs text-warm/80 mb-1">{cluster.titleZh}</p>
              <p className="text-xs text-warm/80 mb-4">{cluster.description}</p>
              <div className="space-y-2">
                {cluster.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="block text-sm text-ink hover:text-china-red transition-colors"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <BackupKitFeature source="travel_guide" />
      </div>

      {/* Optional paid reports after free guides */}
      <div className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <TravelServiceChoices source="travel_guide" available={available} preview={process.env.VERCEL_ENV === "preview"} />
      </div>

      {/* Contextual medical travel cross-promo */}
      <section className="max-w-4xl mx-auto px-4 pb-12">
        <div className="bg-cream/60 rounded-xl border border-sand p-6">
          <h2 className="font-serif text-xl font-bold text-ink mb-2">Planning a health check or medical visit in China?</h2>
          <p className="text-sm text-warm mb-4">
            For a planned health check, specialist visit or hospital inquiry, explore Medora China’s international-patient information and initial inquiry support. Hospitals determine availability and care; this is not a medical recommendation or emergency service.
          </p>
          <a
            href="https://www.medorachina.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block text-sm font-medium text-china-red hover:text-china-red/80 transition-colors"
          >
            Explore hospital information and inquiry options →
          </a>
        </div>
      </section>

      {/* FAQ */}
      <section className="max-w-3xl mx-auto px-4 pb-16">
        <FAQ items={faqs} jsonLd={generateFAQJsonLd(faqs)} />
      </section>
    </main>
  );
}
