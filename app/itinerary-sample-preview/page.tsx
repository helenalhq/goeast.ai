import { notFound } from "next/navigation";
import ItineraryExample from "../china-travel-cards/itinerary/example";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default function ItinerarySamplePreview() {
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "preview/itinerary-before-booking-source-dec15") notFound();
  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <p className="text-sm font-medium text-teal-900">Preview only · no submissions or payments</p>
      <a href="#example" className="inline-flex min-h-11 items-center underline">See an itinerary example</a>
      <ItineraryExample showNext />
      <section id="start-itinerary-review" className="mt-6 scroll-mt-24 rounded-xl border border-teal-200 p-4">
        <h2 className="font-semibold">Free submission entry point</h2>
        <p className="text-sm">In this Preview, the shared button stops here. No sign-in, submission, or payment is connected.</p>
      </section>
    </main>
  );
}
