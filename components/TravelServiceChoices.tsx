import { travelServices, type TravelServiceId } from "@/lib/travel-service-discovery";
import TravelServiceLink from "./TravelServiceLink";

export default function TravelServiceChoices({ source, available, preview = false }: {
  source: "travel_guide" | "pricing";
  available: Readonly<Partial<Record<TravelServiceId, boolean>>>;
  preview?: boolean;
}) {
  // A branch Preview may show a public itinerary sample but cannot take a live order.
  const services = travelServices.filter(service => service.id !== "itinerary" || available.itinerary || preview);
  return (
    <section id="travel-services" aria-labelledby="travel-service-title" className="mb-8 scroll-mt-24 rounded-2xl border border-teal-100 bg-teal-50/50 p-5 sm:p-7">
      <h2 id="travel-service-title" className="font-serif text-2xl font-bold text-ink">
        {source === "travel_guide" ? "What are you trying to decide?" : "Travel reports · one-time purchases"}
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-warm">Start with a free example, then submit your details. Pay only if you choose the report. No subscription is needed.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {services.map(service => {
          const sample = service.id === "itinerary" && preview && !available.itinerary ? "https://www.goeast.ai" + service.sample : service.sample;
          return (
            <article key={service.id} aria-labelledby={`travel-choice-${service.id}`} className="flex min-w-0 flex-col rounded-xl border border-sand bg-white p-4">
              <h3 id={`travel-choice-${service.id}`} className="font-bold text-ink">{service.title}</h3>
              <p className="mt-1 text-sm font-medium text-teal-900">{service.question}</p>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-warm">{service.result}</p>
              {available[service.id] ? <p className="mt-3 text-sm font-semibold text-ink">{service.price} · one-time</p> : <p className="mt-3 text-sm text-warm">Sample only here</p>}
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                {available[service.id] && <TravelServiceLink href={service.href} service={service.id} source={source} type="offer" className="inline-flex min-h-11 items-center rounded-lg bg-teal-800 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-900">{service.primary}</TravelServiceLink>}
                <TravelServiceLink href={sample} service={service.id} source={source} type="sample" className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-900 underline underline-offset-4">See a free example</TravelServiceLink>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
