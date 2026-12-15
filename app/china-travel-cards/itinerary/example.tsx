import TravelServiceLink from "@/components/TravelServiceLink";

export default function ItineraryExample({ showNext = false }: { showNext?: boolean } = {}) {
  return (
    <section id="example" aria-labelledby="example-title" className="mt-9 scroll-mt-24 rounded-2xl border border-teal-200 bg-teal-50/50 p-5 sm:p-7">
      <p className="text-sm font-semibold text-teal-900">Fictional example · Hangzhou to Shanghai</p>
      <h2 id="example-title" className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">A train and a morning flight don’t always fit.</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-700">
        Your report turns a draft route into a day-by-day plan, with the key changes, booking order and sources. Here’s one decision it would help you make.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-slate-950">Original plan</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">Spend the last night in Hangzhou, then take a train toward Shanghai on the morning of a 10:45 flight from Pudong.</p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-white p-4">
          <h3 className="text-sm font-semibold text-teal-950">Revised plan</h3>
          <p className="mt-2 text-sm leading-relaxed text-slate-700"><strong>Keep:</strong> The booked Shanghai stay at the start of the trip and the 10:45 Pudong flight.</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-700"><strong>Change:</strong> Return to Shanghai the day before. A train arriving at Shanghai Hongqiao is not a train to Shanghai Pudong Airport. Plan the airport transfer separately.</p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-slate-700">
        <strong>Book next:</strong> Choose a refundable stay near Pudong, then check trains for the exact date and stations on 12306. If they don’t fit, adjust the previous day instead of relying on a same-morning connection.
      </p>
      <p className="mt-3 text-xs leading-relaxed text-slate-600">
        This excerpt does not show live fares, schedules or availability. Official references:{" "}
        <a className="font-semibold text-teal-900 underline underline-offset-2" href="https://english.shanghai.gov.cn/en-Transportation/20241231/f66f14bbd4b549ab88e6f3aec375790c.html">Shanghai Airport Link Line</a>
        {" · "}
        <a className="font-semibold text-teal-900 underline underline-offset-2" href="https://www.12306.cn/en/">China Railway 12306</a>.
      </p>
      <div className="mt-6 rounded-xl border border-teal-200 bg-white p-4 sm:p-5">
        <p className="text-xs font-semibold text-teal-900">Fictional example · Beijing, Xi’an, Chengdu and Shanghai</p>
        <h3 className="mt-1 text-base font-semibold text-slate-950">Nothing booked yet? Decide what to lock first.</h3>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">You want to visit the Palace Museum in Beijing and take trains between cities. Flights, hotels and trains are all still open.</p>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-700">
          <li><strong>Keep:</strong> The four-city route. Give each stop enough time rather than adding another hotel move.</li>
          <li><strong>Change:</strong> If the Palace Museum is a priority, check its opening calendar before choosing your Beijing dates. Put the visit on a confirmed open day.</li>
          <li><strong>Book next:</strong> Compare a Beijing arrival and Shanghai departure with round-trip options before buying flights. Keep hotels refundable, note their cancellation deadlines, and check your exact trains when sales open on 12306. If a key train or museum slot does not fit, move a flexible day before locking in hotel nights.</li>
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-slate-600">
          Planning example only; no live fares or availability checked.{" "}
          <a className="font-semibold text-teal-900 underline underline-offset-2" href="https://intl.dpm.org.cn/visit">Palace Museum visitor information</a>
          {" · "}
          <a className="font-semibold text-teal-900 underline underline-offset-2" href="https://www.12306.cn/en/">China Railway 12306</a>.
        </p>
      </div>
      {showNext && (
        <div className="mt-6 border-t border-teal-200 pt-4">
          <p className="text-sm font-medium text-slate-800">Have a route in mind? It’s free to submit. If we can help, you’ll see what we can check and when we’ll deliver before you choose whether to pay US$19.90.</p>
          <TravelServiceLink href="#start-itinerary-review" service="itinerary" source="itinerary_sample" type="offer" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900">Start my free itinerary submission</TravelServiceLink>
        </div>
      )}
    </section>
  );
}
