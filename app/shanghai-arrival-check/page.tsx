import { ARRIVAL_HUB, SHANGHAI_SAMPLE, arrivalMetadata, cityArrivalPath } from "@/lib/arrival-guides";
import Link from "next/link";
import { arrivalLiveIntakeVisible, arrivalOrdersVisible } from "@/lib/arrival-orders-runtime";
import SampleExperience, { SampleTrigger } from "./sample-dialog";
import styles from "./arrival.module.css";

export const metadata = arrivalMetadata(
  SHANGHAI_SAMPLE,
  "Shanghai Pudong Airport to Hotel: Personalized Arrival Plan",
  "See free samples of the Shanghai Arrival Check: a personalized Pudong airport-to-hotel plan with an offline PDF, backup route and Chinese address card.",
);

const contents = [
  ["01 · Airport to hotel", "A primary route and a fallback matched to your planned arrival, terminal and hotel, with clear instructions for when to switch."],
  ["02 · Offline PDF", "What to do if you lose data, can’t pay by phone or arrive after hotel check-in hours. Source links and the date each key detail was checked are included."],
  ["03 · Chinese address card", "Your hotel’s Chinese name, address and phone number in an image you can save and show a driver offline."],
];

export const dynamic = "force-dynamic";

export default function ArrivalPage() {
  const previewTesting = process.env.VERCEL_ENV === "preview" && arrivalOrdersVisible();
  const liveIntake=arrivalLiveIntakeVisible();
  return (
    <div className={styles.shell}>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-10">
        <SampleExperience>
          <header className={`${styles.hero} grid gap-6 rounded-3xl p-6 sm:p-10 lg:grid-cols-[1.15fr_.85fr] lg:p-12`}>
            <div>
              <p className="text-xs font-bold tracking-[.14em] text-[#c0f0df]">SHANGHAI ARRIVAL CHECK</p>
              <h1 className="mt-3 max-w-[21ch] text-balance text-4xl font-bold leading-tight tracking-tight sm:text-5xl">From Pudong Airport to your hotel, even without signal.</h1>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-[#e0eeec] sm:text-lg">Know which route fits your arrival and what to do if your flight is late, your phone won’t connect or your payment fails.</p>
              <p className="mt-5 text-2xl font-bold text-white">US$12.90 <span className="text-sm font-normal text-[#d1e4e0]">per trip · one-time price, no subscription</span></p>
              <p className="mt-1.5 text-sm text-[#e0eeec]">{previewTesting ? "Preview test only. Use fictional trip details and test payment." : liveIntake ? "Send your itinerary for review first. You see the delivery deadline and confirm before paying." : "Orders are not open yet. No payment or trip details are collected on this page."}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                <SampleTrigger className={styles.heroPrimary}>See the free sample</SampleTrigger>
                <a href="#how-it-works" className={styles.secondary}>How it works</a>
                {liveIntake && <Link className={styles.secondary} href="/shanghai-arrival-check/order">Start your arrival check</Link>}
                {previewTesting && <Link className={styles.secondary} href="/shanghai-arrival-check/order">Start a test order</Link>}
              </div>
            </div>
            <aside className="self-center rounded-2xl border border-[#c8e7de] bg-[#f4faf8] p-5 text-[#102e35] sm:p-6" aria-labelledby="examples">
              <p className={styles.kicker}>TWO FICTIONAL TRIPS</p>
              <h2 id="examples" className="mt-1 text-2xl font-bold tracking-tight">Same hotel. Different plans.</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#425d63]">See how an afternoon arrival and a late-night flight change the advice. These samples illustrate the report format, not live travel guidance.</p>
              <div className="mt-4 grid gap-2.5">
                <SampleTrigger scenario="late" className={styles.proofItem}><span className={styles.proofTime}>23:35 <small>T2</small></span><span><strong>Late-night arrival</strong><span className="block text-sm text-[#425d63]">Official taxi and offline backup</span></span></SampleTrigger>
                <SampleTrigger scenario="day" className={styles.proofItem}><span className={styles.proofTime}>13:10 <small>T1</small></span><span><strong>Daytime arrival</strong><span className="block text-sm text-[#425d63]">Metro option and when to switch</span></span></SampleTrigger>
              </div>
            </aside>
          </header>
        </SampleExperience>
        <section aria-labelledby="includes" className="rounded-2xl border border-[#dce6e4] bg-white p-5 sm:p-7">
          <h2 id="includes" className="text-2xl font-bold tracking-tight">What’s included</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {contents.map(([title, copy]) => <article key={title} className="rounded-xl border border-[#dce6e4] bg-[#f8fbfa] p-4">
              <h3 className="font-bold text-[#102e35]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#425d63]">{copy}</p>
            </article>)}
          </div>
        </section>
        <section id="how-it-works" aria-labelledby="steps" className="rounded-2xl border border-[#dce6e4] bg-white p-5 sm:p-7">
          <h2 id="steps" className="text-2xl font-bold tracking-tight">{liveIntake?"How ordering works":"How ordering will work"}</h2>
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-[#425d63]">
            <li>Provide your arrival date, flight number and hotel. If the flight or hotel branch is ambiguous, we’ll ask before offering checkout.</li>
            <li>Review the trip details, one-time price and specific delivery deadline before deciding whether to pay.</li>
            <li>After payment, we check the flight, hotel and route against current sources before releasing the PDF and address card to your order.</li>
          </ol>
          <p className="mt-4 text-sm text-[#425d63]">This is an information service. It does not book rides, track flights live, or guarantee a transport schedule or payment method.</p>
        </section>
        <section aria-labelledby="support" className="rounded-2xl border border-[#dce6e4] bg-white p-5 sm:p-7">
          <h2 id="support" className="text-xl font-bold">Support and refunds</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#425d63]">For questions about the report or a future order, contact <a className="font-semibold text-[#006557] underline" href="mailto:help@goeast.ai">help@goeast.ai</a>. {liveIntake?"If you have an issue, contact us with your Creem order reference. Review the applicable terms before paying.":"Orders are not open, so there is no charge to refund. Before checkout opens, we’ll show the refund terms that apply to this report."} Your statutory rights are unaffected.</p>
          <nav aria-label="Product policies" className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-[#006557]">
            <Link className="underline" href="/terms">Terms of Service</Link>
            <Link className="underline" href="/privacy">Privacy Policy</Link>
            <Link className="underline" href={cityArrivalPath("shanghai")}>Free guide to Pudong and Hongqiao</Link>
            <Link className="underline" href={ARRIVAL_HUB}>All China airport guides</Link>
            <Link className="underline" href="/china-travel-guide">Free China travel guide</Link>
          </nav>
        </section>
      </div>
    </div>
  );
}
