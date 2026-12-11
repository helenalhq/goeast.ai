import { travelServices, type TravelServiceId } from "@/lib/travel-service-discovery";
import TravelServiceLink from "./TravelServiceLink";

export default function TravelServiceChoices({ source, available }: {
  source: "travel_guide" | "pricing";
  available: Readonly<Partial<Record<TravelServiceId, boolean>>>;
}) {
  const services = travelServices.filter(service =>
    (source === "travel_guide" || service.id !== "arrival") && (service.id !== "itinerary" || available.itinerary)
  );
  return (
    <section aria-labelledby="travel-service-title" className="mb-8 rounded-2xl border border-teal-100 bg-teal-50/50 p-5 sm:p-7">
      <h2 id="travel-service-title" className="font-serif text-2xl font-bold text-ink">
        {source === "travel_guide" ? "What are you trying to decide?" : "More help planning your China trip"}
      </h2>
      <p className="mt-2 max-w-2xl text-sm text-warm">Start with a free example. Pay once only if you choose a personalized report.</p>
      <div className={`mt-4 grid gap-3 ${source === "travel_guide" ? "lg:grid-cols-3" : "sm:grid-cols-2"}`}>
        {services.map(service => (
          <article key={service.id} className="flex flex-col rounded-xl border border-sand bg-white p-4">
            <h3 className="font-bold text-ink">{service.title}</h3>
            <p className="mt-1 text-sm font-medium text-teal-900">{service.question}</p>
            <p className="mt-2 text-sm leading-relaxed text-warm">{service.result}</p>
            {available[service.id] && <p className="mt-3 text-sm font-semibold text-ink">{service.price} · one-time</p>}
            <div className="mt-auto flex flex-wrap gap-x-4 pt-2">
              {available[service.id] && <TravelServiceLink href={service.href} service={service.id} source={source} type="offer" className="inline-flex min-h-11 items-center font-semibold text-sm text-teal-900 underline underline-offset-4">{service.primary}</TravelServiceLink>}
              <TravelServiceLink href={service.sample} service={service.id} source={source} type="sample" className="inline-flex min-h-11 items-center text-sm text-teal-900 underline underline-offset-4">See a free example</TravelServiceLink>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
