import TravelServiceLink from "@/components/TravelServiceLink";
import { travelServices } from "@/lib/travel-service-discovery";

const entries = {
  "china-esim-foreigner-guide": {
    service: "arrival", source: "esim_guide",
    tip: "Before you fly, screenshot your hotel’s Chinese address and the pickup instructions. An eSIM won’t help if your phone dies or you can’t connect right away.",
    label: "See an airport-to-hotel backup plan",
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
  "china-high-speed-rail-12306-guide": {
    service: "itinerary", source: "rail_guide",
    tip: "Not sure your train stations, connections and fixed bookings fit together?",
    label: "See how we revise a sample China itinerary",
  },
} as const;

export default function TravelArticleEntry({ slug, itineraryOpen = false }: { slug: string; itineraryOpen?: boolean }) {
  if (!Object.hasOwn(entries, slug)) return null;
  const entry = entries[slug as keyof typeof entries];
  if (entry.service === "itinerary" && !itineraryOpen) return null;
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
