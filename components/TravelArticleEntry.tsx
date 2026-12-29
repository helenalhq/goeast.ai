import TravelServiceLink from "@/components/TravelServiceLink";
import { travelServices } from "@/lib/travel-service-discovery";
import { ITINERARY_EXAMPLE, ITINERARY_PATH } from "@/lib/itinerary-preview/discovery";
import { itineraryOrigin } from "@/lib/itinerary-preview/runtime";

export const ESIM_GUIDE_SLUG = "china-esim-foreigner-guide";
export const DIDI_GUIDE_SLUG = "didi-english-guide-china";
export const TRANSLATION_GUIDE_SLUG = "best-translation-apps-china-travel";

const RAIL_SLUG = "china-high-speed-rail-12306-guide";

function PudongRailExample({ itineraryOpen, itineraryPreview }: { itineraryOpen: boolean; itineraryPreview: boolean }) {
  const origin = itineraryPreview ? itineraryOrigin : "";
  return (
    <>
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
      <p className="mt-4 text-sm font-semibold text-teal-950">
        If your train has already left or is about to leave, check your original booking channel now. Do not wait for a paid itinerary review.
      </p>
    </section>
    {(itineraryOpen || itineraryPreview) && (
      <section aria-labelledby="rail-planning-review-title" className="mb-10 rounded-2xl border border-teal-200 bg-white p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-900">Planning ahead · not an emergency booking service</p>
        <h3 id="rail-planning-review-title" className="mt-2 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">Still choosing trains or hotels for the rest of your trip?</h3>
        <p className="mt-3 text-sm leading-relaxed text-slate-700">Send your route and what is already booked. We check connections, alternative stations, and which reservations to make next. No promised seats or tickets.</p>
        <p className="mt-3 text-sm leading-relaxed text-slate-700"><strong>Fictional planning example:</strong> input: four days in Shanghai and Hangzhou, with a booked Pudong departure. Output: a revised city order, what to keep, which station and transfer to check, and a fallback if the intended connection does not fit.</p>
        <p className="mt-3 text-sm font-semibold text-teal-950">Free to submit. US$19.90 only if you accept the offer and delivery time.</p>
        {itineraryPreview && <p className="mt-1 text-xs text-slate-700">Preview uses a test account. No real payment.</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {itineraryOpen && !itineraryPreview && (
            <TravelServiceLink
              href={ITINERARY_EXAMPLE}
              service="itinerary" source="rail_guide" type="sample"
              className="inline-flex min-h-11 items-center rounded-xl border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-950 hover:bg-teal-50"
            >
              See another example: Hangzhou to a morning Pudong flight
            </TravelServiceLink>
          )}
          {itineraryPreview && <a href="#hangzhou-pudong-flight" className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-950 underline underline-offset-4">Read the free planning example below</a>}
          <TravelServiceLink
            href={origin + ITINERARY_PATH}
            service="itinerary" source="rail_guide" type="offer"
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900"
          >
            Review my itinerary
          </TravelServiceLink>
        </div>
      </section>
    )}
    </>
  );
}

function TranslationPlanningReview({ itineraryOpen, itineraryPreview }: { itineraryOpen: boolean; itineraryPreview: boolean }) {
  if (!itineraryOpen && !itineraryPreview) return null;
  return (
    <section aria-labelledby="translation-planning-title" className="mb-10 rounded-2xl border border-teal-200 bg-white p-5 sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-wide text-teal-900">Optional trip planning · not a translation service</p>
      <h3 id="translation-planning-title" className="mt-2 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">Planning more than one city?</h3>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">Send your existing itinerary before committing to more bookings. We check your planned route, key transfers and what to book next. No live ticket or hotel availability is promised.</p>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">For example, if your route includes a Shanghai hotel and a train from Hongqiao, send the hotel branch, railway station and any fixed bookings. A review returns the connection risks and the changes to confirm before you book; it does not translate or book anything.</p>
      <p className="mt-3 text-sm font-semibold text-teal-950">Free to submit. US$19.90 only if you accept the offer and delivery time.</p>
      {itineraryPreview && <p className="mt-1 text-xs text-slate-700">Preview uses a test account. No real payment.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {itineraryOpen && !itineraryPreview && <TravelServiceLink href={ITINERARY_EXAMPLE} service="itinerary" source="translation_guide" type="sample" className="inline-flex min-h-11 items-center rounded-xl border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-950 hover:bg-teal-50">See a free example</TravelServiceLink>}
        <TravelServiceLink href={(itineraryPreview ? itineraryOrigin : "") + ITINERARY_PATH} service="itinerary" source="translation_guide" type="offer" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900">Review my itinerary</TravelServiceLink>
      </div>
    </section>
  );
}

function DidiPlanningReview({ itineraryOpen, itineraryPreview }: { itineraryOpen: boolean; itineraryPreview: boolean }) {
  if (!itineraryOpen && !itineraryPreview) return null;
  return (
    <section aria-labelledby="didi-planning-title" className="mb-10 rounded-2xl border border-teal-200 bg-white p-5 sm:p-7">
      <p className="text-xs font-semibold uppercase tracking-wide text-teal-900">Optional planning · not ride booking</p>
      <h3 id="didi-planning-title" className="mt-2 text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">Choosing a hotel before your next train?</h3>
      <p className="mt-3 text-sm leading-relaxed text-slate-700">Send your route, fixed flight or train plans and hotel area before you commit. We check connections, alternatives and what to book first. We do not book a ride or promise its fare or availability.</p>
      <p className="mt-3 text-sm font-semibold text-teal-950">Free to submit. US$19.90 only if you accept the offer and delivery time.</p>
      {itineraryPreview && <p className="mt-1 text-xs text-slate-700">Preview uses a test account. No real payment.</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {itineraryOpen && !itineraryPreview && <TravelServiceLink href={ITINERARY_EXAMPLE} service="itinerary" source="didi_guide" type="sample" className="inline-flex min-h-11 items-center rounded-xl border border-teal-700 px-4 py-2 text-sm font-semibold text-teal-950 hover:bg-teal-50">See a free example</TravelServiceLink>}
        <TravelServiceLink href={(itineraryPreview ? itineraryOrigin : "") + ITINERARY_PATH} service="itinerary" source="didi_guide" type="offer" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900">Review my itinerary</TravelServiceLink>
      </div>
    </section>
  );
}

const entries = {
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

function OfflineAddressCard() {
  const fields = [
    ["Airport + terminal", "机场＋航站楼"],
    ["Hotel name and branch in Chinese", "酒店中文名＋分店"],
    ["Street address", "中文地址"],
    ["Front desk phone", "酒店前台电话"],
  ];
  return (
    <section aria-labelledby="offline-address-title" className="mb-10 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-teal-950 sm:p-6">
      <div className="select-text rounded-xl border border-teal-100 bg-white p-4">
        <h3 id="offline-address-title" className="text-xl font-semibold">Save this before landing</h3>
        <dl className="mt-3 space-y-2 text-sm leading-snug">
          {fields.map(([en, zh]) => (
            <div key={en}>
              <dt className="font-semibold">{en} <span lang="zh-Hans" className="font-normal">/ {zh}</span></dt>
              <dd aria-hidden="true" className="h-4 border-b border-dashed border-teal-300" />
            </div>
          ))}
        </dl>
        <p className="mt-3 text-sm">Show your driver: <span lang="zh-Hans" className="font-semibold">师傅您好，请送我到这个地址。谢谢！</span></p>
      </div>
      <p className="mt-3 text-sm leading-relaxed">Fill it in from your booking or ask your hotel for the Chinese address. Save a screenshot offline. Use the terminal’s official taxi rank if you can’t use a ride app.</p>
      <TravelServiceLink
        className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
        href={travelServices.find(service => service.id === "arrival")!.sample}
        service="arrival" source="esim_guide" type="sample"
      >
        See a filled-in example
      </TravelServiceLink>
    </section>
  );
}

export default function TravelArticleEntry({
  slug, itineraryOpen = false, itineraryPreview = false,
}: { slug: string; itineraryOpen?: boolean; itineraryPreview?: boolean }) {
  if (slug === ESIM_GUIDE_SLUG) return <OfflineAddressCard />;
  if (slug === RAIL_SLUG) return <PudongRailExample itineraryOpen={itineraryOpen} itineraryPreview={itineraryPreview} />;
  if (slug === DIDI_GUIDE_SLUG) return <DidiPlanningReview itineraryOpen={itineraryOpen} itineraryPreview={itineraryPreview} />;
  if (slug === TRANSLATION_GUIDE_SLUG) return <TranslationPlanningReview itineraryOpen={itineraryOpen} itineraryPreview={itineraryPreview} />;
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
