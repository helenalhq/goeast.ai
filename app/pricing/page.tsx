import { getKitConfig } from "@/lib/backup-kit-access";
import { hotelPublicEntryOpen } from "@/lib/hotel-checkout.mjs";
import { itineraryDiscoveryOpen } from "@/lib/itinerary-preview/discovery";
import TravelServiceChoices from "@/components/TravelServiceChoices";
import { arrivalPublicOrderingOpen } from "@/lib/arrival-orders-runtime";
import { headers } from "next/headers";
import { travelSocial } from "@/lib/travel-social";
import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import TryIChingLink from "@/components/TryIChingLink";
import ExampleViewed from "./example-viewed";
import {
  SAMPLE_DEMO_CONDITIONS,
  SAMPLE_QUESTION,
  SAMPLE_FREE,
  SAMPLE_PRO,
} from "@/lib/sample-reading";

export const dynamic = "force-dynamic";

const title = "GoEast Pricing | China Travel Reports and Offline Toolkit";
const description = "See GoEast pricing for personalized China arrival, hotel comparison and itinerary review reports. Free examples and free cultural resources.";
export const metadata: Metadata = {
  title, description, ...travelSocial("/pricing", title, description),
  alternates: { canonical: "/pricing" },
};

export default async function PricingPage() {
  const host=(await headers()).get("host");
  const orderingOpen=await arrivalPublicOrderingOpen(host);

  const freeFeatures = [
    "3 AI Oracle consultations per day",
    "Browse all philosophers and schools",
    "Access public I Ching and Zi Wei content",
    "Read China travel and philosophy guides",
  ];


  return (
    <div className="max-w-4xl mx-auto px-4 py-16">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Pricing",
          url: "https://www.goeast.ai/pricing",
          description:
            "Compare one-time China travel reports for airport transfers, hotel choices and itinerary reviews. Free cultural content and account support for current members.",
        }}
      />

      <div className="text-center mb-12">
        <h1 className="text-3xl md:text-4xl font-bold text-ink mb-4">
          Simple, transparent pricing
        </h1>
        <p className="text-warm max-w-xl mx-auto">
          Travel reports are one-time purchases. Cultural readings remain free to explore; new philosophy purchases are closed.
        </p>
      </div>

      <nav aria-label="Pricing categories" className="mb-5 flex flex-wrap gap-x-5 border-b border-sand text-sm font-semibold text-teal-950">
        <Link href="#travel-services" className="inline-flex min-h-11 items-center underline underline-offset-4">Travel reports</Link>
        <Link href="#philosophy-plans" className="inline-flex min-h-11 items-center underline underline-offset-4">Free cultural readings</Link>
      </nav>
      <section className="mb-6 rounded-xl border border-sand bg-cream p-5"><h2 className="text-xl font-semibold text-ink">China Airport &amp; Rail Backup Kit</h2><p className="mt-2 text-sm text-warm">Download the free 3-page offline PDF sample. {getKitConfig()?.mode==="prod"?"The complete 17-page kit is US$5.99 once, available for download after payment.":"The planned full kit is a separate one-time travel product; live checkout is not enabled yet."}</p><Link href="/china-airport-rail-backup-kit" className="mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4 text-teal-950">View toolkit and free sample →</Link></section>
      <TravelServiceChoices source="pricing" preview={process.env.VERCEL_ENV === "preview"} available={{ arrival: orderingOpen, hotel: hotelPublicEntryOpen(host), itinerary: host === "www.goeast.ai" && itineraryDiscoveryOpen() }} />

      <h2 id="philosophy-plans" className="mb-5 scroll-mt-24 border-t border-sand pt-6 text-2xl font-bold text-ink">Free Chinese philosophy resources</h2>
      <div className="grid md:grid-cols-2 gap-6 mb-12">
        {/* Free tier */}
        <div className="rounded-xl border border-sand bg-white p-8">
          <h2 className="text-xl font-semibold text-ink mb-2">Free</h2>
          <p className="text-sm text-warm mb-6">For curious explorers</p>
          <div className="mb-6">
            <span className="text-4xl font-bold text-ink">$0</span>
            <span className="text-warm">/month</span>
          </div>
          <ul className="space-y-3 mb-8">
            {freeFeatures.map((feature) => (
              <li key={feature} className="flex items-start gap-3 text-sm text-ink">
                <svg
                  className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                {feature}
              </li>
            ))}
          </ul>
          <Link
            href="/consult"
            className="block w-full text-center px-6 py-2.5 rounded-lg border border-sand text-ink text-sm font-medium hover:bg-cream/50 transition-colors"
          >
            Try a free reading →
          </Link>
        </div>

        <div className="rounded-xl border border-sand bg-cream p-8">
          <h2 className="text-xl font-semibold text-ink mb-2">Existing customers</h2>
          <p className="text-sm leading-relaxed text-warm mb-4">New philosophy subscriptions and new Career Decision Report purchases are closed. Existing membership benefits, renewal and cancellation settings, and purchased reports are unchanged.</p>
          <Link href="/account" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4 text-ink">Manage your account and past purchases →</Link>
        </div>
      </div>

      {/* Real same-condition example — verbatim excerpts from docs/samples/ */}
      <section id="example" className="mb-12 p-6 bg-cream rounded-xl border border-sand">
        <ExampleViewed />
        <h2 className="text-lg font-semibold text-ink mb-2">
          Historical example: the same cast, two readings
        </h2>
        <p className="text-xs text-warm/70 mb-6 break-words">{SAMPLE_DEMO_CONDITIONS} This example remains available for cultural study; new Pro purchases are closed.</p>
        <div className="grid md:grid-cols-2 gap-4">
          {/* Free card */}
          <div className="p-4 bg-white rounded-lg border border-sand break-words">
            <p className="font-medium text-ink mb-2 text-sm">Free reading (excerpt)</p>
            <p className="text-sm italic text-warm mb-3 break-words">“{SAMPLE_QUESTION}”</p>
            <div className="text-sm text-ink/90 space-y-3">
              <div className="text-xs leading-relaxed break-words">{SAMPLE_FREE.traditional}</div>
              <p className="text-[11px] text-warm/70">
                (The free reading also interprets the transformed hexagram — elided here; full text linked below.)
              </p>
              <div className="text-xs leading-relaxed break-words">{SAMPLE_FREE.interpretation}</div>
              <div>
                <p className="text-xs font-semibold text-ink mb-1">Reflection</p>
                <ul className="text-xs leading-relaxed space-y-1 text-warm break-words">
                  {SAMPLE_FREE.reflection.split("\n").map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="text-xs text-warm/60 mt-4 pt-3 border-t border-sand">
              Excerpt — full unedited readings:{" "}
              <a
                href="/examples/iching-writing-habit"
                className="underline hover:text-china-red break-words"
              >
                view complete Free and Pro readings →
              </a>
            </p>
          </div>
          {/* Pro card — only what Pro adds */}
          <div className="p-4 bg-white rounded-lg border-2 border-china-red break-words">
            <p className="font-medium text-china-red mb-2 text-sm">
              Pro deep reading (excerpt) — everything in Free, plus:
            </p>
            <div className="text-sm text-ink/90 space-y-3">
              <div>
                <p className="text-xs font-semibold text-ink mb-1">Going Deeper</p>
                <div className="text-xs leading-relaxed break-words">
                  {SAMPLE_PRO.goingDeeper.split("\n\n").map((para) => (
                    <p key={para} className="mb-2 last:mb-0">{para}</p>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-semibold text-ink mb-1">Deeper reflection</p>
                <ul className="text-xs leading-relaxed space-y-1 text-warm break-words">
                  {SAMPLE_PRO.deeperReflection.split("\n").map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
              <div className="text-xs italic text-warm break-words">{SAMPLE_PRO.followUp}</div>
            </div>
            <p className="text-xs text-warm/60 mt-4 pt-3 border-t border-sand">
              Excerpt — full unedited readings:{" "}
              <a
                href="/examples/iching-writing-habit"
                className="underline hover:text-china-red break-words"
              >
                view complete Free and Pro readings →
              </a>
            </p>
          </div>
        </div>
        <div className="text-center mt-6 flex flex-wrap justify-center gap-3">
          <TryIChingLink
            source="pricing"
            className="inline-block px-6 py-2.5 rounded-lg bg-china-red text-white text-sm font-medium hover:bg-china-red/90 transition-colors no-underline"
          >
            Try I Ching →
          </TryIChingLink>
          <Link
            href="/iching"
            className="inline-block px-6 py-2.5 rounded-lg border border-sand text-ink text-sm font-medium hover:border-china-red hover:text-china-red transition-colors"
          >
            Browse hexagrams
          </Link>
        </div>
      </section>

      <div className="text-center text-sm text-warm">
        <p>
          Questions? Read our{" "}
          <Link href="/terms" className="text-china-red hover:underline">
            Terms of Service
          </Link>{" "}
          or{" "}
          <Link href="/contact" className="text-china-red hover:underline">
            contact us
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
