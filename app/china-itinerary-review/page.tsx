import type { Metadata } from "next";
import Link from "next/link";
import { ITINERARY_PATH, ITINERARY_SERVICE_PATH, itineraryDiscoveryOpen } from "@/lib/itinerary-preview/discovery";
import { itineraryOrigin } from "@/lib/itinerary-preview/runtime";
import { travelSocial } from "@/lib/travel-social";
import TravelGuideEntryTracker from "@/components/TravelGuideEntryTracker";
import TravelServiceLink from "@/components/TravelServiceLink";
import ItineraryExample from "../china-travel-cards/itinerary/example";

const title = "China Itinerary Review | A written trip plan for US$19.90 | GoEast";
const description = "Review your China route before booking. Get a revised day-by-day plan, transfer checks, booking priorities and fallback options in one written PDF. Free to submit.";

export const metadata: Metadata = {
  title, description,
  alternates: { canonical: "https://www.goeast.ai" + ITINERARY_SERVICE_PATH },
  ...travelSocial(ITINERARY_SERVICE_PATH, title, description),
  ...(process.env.VERCEL_ENV === "preview" ? { robots: { index: false, follow: false } } : {}),
};

// Public, read-only information. The separate intake route owns authentication,
// eligibility, private IDs, submissions and payment. Never fetch a buyer here.
export default function ChinaItineraryReview() {
  const open = itineraryDiscoveryOpen();
  const preview = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "feat/chatgpt-geo-intent-20261229";
  return <main className="mx-auto max-w-4xl px-5 py-14">
    <TravelGuideEntryTracker source="itinerary_service" />
    <header className="mb-8 max-w-2xl">
      <p className="mb-4 inline-block rounded-full bg-teal-50 px-4 py-1.5 text-sm font-semibold text-teal-950">Personalized trip planning · written report</p>
      <h1 className="text-4xl font-semibold tracking-tight text-slate-950 md:text-5xl">China itinerary review before you book</h1>
      <p className="mt-4 text-lg leading-relaxed text-slate-600">Have a China route in mind? Get a practical second look at your city order, airport and railway transfers, fixed reservations and what to book next.</p>
      <p className="mt-4 font-semibold text-teal-900">US$19.90 per trip · One-time payment, only after you accept a reviewed offer.</p>
      {(open || preview) ? <div className="mt-5 flex flex-wrap gap-3">
        <TravelServiceLink href={(preview ? itineraryOrigin : "") + ITINERARY_PATH} service="itinerary" source="itinerary_service" type="offer" className="inline-flex min-h-11 items-center rounded-xl bg-teal-800 px-5 py-2.5 text-sm font-semibold text-white">{preview ? "Open test intake" : "Submit my route for free"}</TravelServiceLink>
        <a href="#example" className="inline-flex min-h-11 items-center rounded-xl border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-950">See a fictional example</a>
      </div> : <p className="mt-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-700">New requests are not open right now. The free example below is still available.</p>}
      {preview && <p className="mt-2 text-sm text-slate-600">Preview only. Test account and fictional trips; no real payment.</p>}
    </header>
    <section aria-labelledby="deliverable-title" className="rounded-2xl border border-teal-200 bg-teal-50/50 p-5 sm:p-7">
      <h2 id="deliverable-title" className="text-xl font-semibold text-slate-950">What you receive for US$19.90</h2>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">One written PDF: a revised day-by-day itinerary, key changes, the important transfer risks, reservation priorities, backup options and source links. This is a planning review of a route you propose, not a full travel agency service.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 text-sm leading-relaxed text-slate-700">
        <div><h3 className="font-semibold text-slate-950">What to submit</h3><p className="mt-1">Arrival and departure dates, cities in order, fixed bookings and what matters most. No passport, payment card or confirmation numbers.</p></div>
        <div><h3 className="font-semibold text-slate-950">How it works</h3><p className="mt-1">Sign in with your verified email to submit free. If we can help, we send an offer with scope and delivery time. Pay only if you accept it.</p></div>
        <div><h3 className="font-semibold text-slate-950">When it helps</h3><p className="mt-1">Before buying trains or hotels, or when a booked flight limits the remaining route. A rough route is enough to start; already booked plans can be included.</p></div>
        <div><h3 className="font-semibold text-slate-950">What it does not cover</h3><p className="mt-1">No ticket or hotel booking, live availability or fare guarantee, visa advice, guaranteed connections or urgent disruption support. Contact your original provider immediately for a missed train or flight.</p></div>
      </div>
    </section>
    <ItineraryExample />
    <footer className="mt-8 flex flex-wrap gap-4 text-sm underline"><Link href="/china-travel-guide">Free China travel guides</Link><Link href="/terms#china-itinerary-review">Terms and refund policy</Link><Link href="/privacy">Privacy</Link><Link href="/contact">Get help</Link></footer>
  </main>;
}
