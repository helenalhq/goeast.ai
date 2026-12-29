import { SHANGHAI_SAMPLE } from "./arrival-guides";
import { HOTEL_PATH } from "./hotel-checkout.mjs";
import { ITINERARY_EXAMPLE, ITINERARY_SERVICE_PATH } from "./itinerary-preview/discovery";

export const HOTEL_SAMPLE_PATH = "/china-travel-cards/hotel/sample";

export const travelServices = [
  {
    id: "arrival", title: "China Arrival Check", question: "How do I get from the airport to my hotel?",
    result: "Get a primary route, a backup and a Chinese hotel address card. Paid reports cover selected verified routes in Shanghai, Beijing, Guangzhou, Chongqing and Chengdu.",
    price: "US$12.90 per eligible trip", href: SHANGHAI_SAMPLE, primary: "Check arrival coverage",
    sample: SHANGHAI_SAMPLE + "#examples",
  },
  {
    id: "hotel", title: "Hotel Decision Card", question: "Which of my two shortlisted hotels should I book?",
    result: "Get a clear pick based on your itinerary, with trade-offs and what to check before booking. No booking, live room rates or availability.",
    price: "US$9.90 per comparison", href: HOTEL_PATH, primary: "Compare my hotels",
    sample: HOTEL_SAMPLE_PATH,
  },
  {
    id: "itinerary", title: "China Itinerary Review", question: "Does my route make sense before I book?",
    result: "Get a revised day-by-day plan that keeps your fixed bookings, checks key transfers and tells you what to book next. Submit your route before deciding whether to pay.",
    price: "US$19.90 per trip", href: ITINERARY_SERVICE_PATH, primary: "Review my itinerary",
    sample: ITINERARY_EXAMPLE,
  },
] as const;
export type TravelServiceId = typeof travelServices[number]["id"];

export function travelServiceDiscoveryLines(available: Readonly<Partial<Record<TravelServiceId, boolean>>>) {
  const origin = "https://www.goeast.ai";
  return travelServices.flatMap(service => {
    if (!available[service.id]) return service.id === "itinerary" ? [] : [
      `- [${service.title} example](${origin + service.sample}): Free example. Not currently accepting orders through this entry.`,
    ];
    return [
      `- [${service.title}](${origin + service.href}): ${service.price}, one-time. ${service.result} [Free example](${origin + service.sample}).`,
    ];
  });
}
