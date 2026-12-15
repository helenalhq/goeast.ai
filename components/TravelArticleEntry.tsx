import TravelServiceLink from "@/components/TravelServiceLink";
import { travelServices } from "@/lib/travel-service-discovery";
import { ITINERARY_EXAMPLE, ITINERARY_PATH } from "@/lib/itinerary-preview/discovery";
import { itineraryOrigin } from "@/lib/itinerary-preview/runtime";

const RAIL_SLUG = "china-high-speed-rail-12306-guide";

function PudongRailExample({ itineraryOpen, itineraryPreview }: { itineraryOpen: boolean; itineraryPreview: boolean }) {
  const origin = itineraryPreview ? itineraryOrigin : "";
  return (
    <section aria-labelledby="pudong-rail-example-title" className="mb-10 rounded-2xl border border-teal-200 bg-teal-50/60 p-5 sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-wide text-teal-900">Free worked example · Pudong to Hongqiao</p>
      <h3 id="pudong-rail-example-title" className="mt-2 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">Your flight is late and your Hongqiao train is already booked.</h3>
      <dl className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
        <div>
          <dt className="font-semibold text-slate-950">Check: Can you still make the train?</dt>
          <dd>Work back from the boarding cutoff. Count immigration, baggage claim, the wait and ride on the Airport Link to Hongqiao Airport T2, then the walk to the railway station, security and finding your gate.</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-950">Change: If the train has left, open the booking now.</dt>
          <dd>With an eligible ticket and an unused change, check for seats before midnight on the date printed on your ticket (China time). A later same-day train has no change fee, though the fare may differ. A train on a later date may be available for a fee. Check your booking channel now; its service hours can end earlier.</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-950">Keep: Don’t cancel your hotel before checking the terms.</dt>
          <dd>If no later train works, compare staying in Shanghai and leaving the next day. Check the late-arrival and cancellation terms before replacing your booking, and tell your hotel if your arrival changes.</dd>
        </div>
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-slate-700">
        This example does not check live seats or scheduled times. Separately booked flights and trains are not automatically protected.{" "}
        <a className="font-semibold text-teal-900 underline underline-offset-2" href="https://help.12306.cn/cms/answer/h5/00161036901159751742448a5bdbefe0">12306 change rules</a>
        {" · "}
        <a className="font-semibold text-teal-900 underline underline-offset-2" href="https://www.12306.cn/en/faq.html?item=0">English ticket help</a>
      </p>
      {(itineraryOpen || itineraryPreview) && (
        <div className="mt-5 border-t border-teal-200 pt-4">
          <p className="text-sm text-slate-800">Free to submit. US$19.90 only if you accept the offer.</p>
          {itineraryPreview && <p className="mt-1 text-xs text-slate-700">Preview uses a test account. No real payment.</p>}
          <TravelServiceLink
            href={origin + ITINERARY_PATH}
            service="itinerary" source="rail_guide" type="offer"
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900"
          >
            Review my itinerary
          </TravelServiceLink>
          {/* The separate test intake does not render the live #example target. */}
          {itineraryOpen && !itineraryPreview && <div>
            <TravelServiceLink
              href={ITINERARY_EXAMPLE}
              service="itinerary" source="rail_guide" type="sample"
              className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-teal-950 underline underline-offset-4"
            >
              See another example: Hangzhou to a morning Pudong flight
            </TravelServiceLink>
          </div>}
        </div>
      )}
    </section>
  );
}

const entries = {
  "china-esim-foreigner-guide": {
    service: "arrival", source: "esim_guide",
    tip: "Before you fly, save your airport terminal, exact hotel branch, Chinese address and front-desk number offline. The free example shows an address card and a backup route.",
    label: "See a free airport-to-hotel example",
  },
  "google-maps-in-china-alternatives": {
    service: "arrival", source: "maps_guide",
    tip: "When you save your route, pin the exact arrival terminal and your hotel’s branch, not just its English name. Keep the Chinese address in a screenshot.",
    label: "See how we plan an airport transfer",
  },
  "top-10-apps-for-china-travel": {
    service: "hotel", source: "apps_guide",
    tip: "Before booking a hotel, pin the exact branch and map the two trips you’ll make most often. A cheaper room may mean a longer ride every day.",
    label: "See a side-by-side hotel comparison",
    anchor: "#where-to-stay",
  },
} as const;

export default function TravelArticleEntry({
  slug, itineraryOpen = false, itineraryPreview = false,
}: { slug: string; itineraryOpen?: boolean; itineraryPreview?: boolean }) {
  if (slug === RAIL_SLUG) return <PudongRailExample itineraryOpen={itineraryOpen} itineraryPreview={itineraryPreview} />;
  if (!Object.hasOwn(entries, slug)) return null;
  const entry = entries[slug as keyof typeof entries];
  const example = travelServices.find(service => service.id === entry.service)!.sample;
  return (
    <aside aria-label="Put this guide into practice" className="mb-8 rounded-lg border border-teal-200 bg-teal-50 p-5 text-sm leading-relaxed text-teal-950">
      <p>{entry.tip}</p>
      <TravelServiceLink
        className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        href={example + ("anchor" in entry ? entry.anchor : "")}
        service={entry.service}
        source={entry.source}
        type="sample"
      >
        {entry.label}
      </TravelServiceLink>
    </aside>
  );
}
