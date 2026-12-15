import { travelSocial } from "@/lib/travel-social";
import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { hotelPublicEntryOpen } from "@/lib/hotel-checkout.mjs";
import { HOTEL_SAMPLE_PATH } from "@/lib/travel-service-discovery";
import HotelDecisionSample from "../../hotel-decision-sample";
import TravelServiceLink from "@/components/TravelServiceLink";
import { TRIP_SERVICES_HREF } from "@/lib/travel-journey";
import styles from "../../travel-cards.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const publicSample = (await headers()).get("host") === "www.goeast.ai" && process.env.VERCEL_ENV === "production";
  const title = "Xintiandi vs The Bund: Where to Stay in Shanghai | GoEast";
  const description = "Choose between Xintiandi and The Bund for a first Shanghai trip. Compare Andaz Xintiandi and Hyatt on the Bund, with three practical checks before booking.";
  return { title, description, ...travelSocial(HOTEL_SAMPLE_PATH, title, description),
    ...(publicSample ? { alternates: { canonical: HOTEL_SAMPLE_PATH } } : { robots: { index: false, follow: false } }),
  };
}

export default async function HotelDecisionSamplePage() {
  const orderingOpen=hotelPublicEntryOpen((await headers()).get("host"));
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.kicker}>GOEAST / HOTEL DECISION CARD</p>
        <h1>Andaz Xintiandi or Hyatt on the Bund?</h1>
        <p>A worked Shanghai example with a clear pick, when the other hotel makes sense, and what to confirm before booking.</p>
        <p className={`mt-3 ${styles.note}`}>Free sample. No sign-in needed.{!orderingOpen && " New orders are not open."}</p>
        {orderingOpen && <Link className={`mr-3 mt-4 ${styles.primary}`} href="/china-travel-cards/hotel">Compare my hotels</Link>}
        <Link className={`mt-4 ${styles.secondary}`} href={TRIP_SERVICES_HREF}>Back to travel choices</Link>
      </header>
      <section id="where-to-stay" className={`scroll-mt-24 ${styles.sample}`} aria-labelledby="where-to-stay-title">
        <h2 id="where-to-stay-title">Should I stay in Xintiandi or near The Bund?</h2>
        <p><strong>Choose based on where you’ll spend most of your time.</strong> Xintiandi fits a trip centered on Fuxing Park, Sinan Mansions and Huaihai Road. A hotel near The Bund makes more sense if the waterfront is the main reason for the stay. If it’s just one evening, compare the travel for your other days before paying more for the waterfront location.</p>
        <h3>Three things to compare before you book</h3>
        <ol>
          <li>Put the exact hotel branches and your first activity each day on a map. Compare the routes you’ll repeat, not the map distance to one landmark.</li>
          <li>Match the same dates, occupancy, taxes and cancellation terms. For a skyline view, confirm the named room category on the hotel’s own booking page.</li>
          <li>If you arrive late, confirm your hotel’s check-in arrangements and save its Chinese address. Don’t assume similar branch names refer to the same building.</li>
        </ol>
        <p className={styles.limit}>Neighborhood references:{" "}
          <a href="https://english.shanghai.gov.cn/en-Latest-WhatsNew/20261029/c7111612c8b742a8bd6d7baffae3e7b3.html">Shanghai’s Xintiandi and Fuxing Park guide</a>{" · "}
          <a href="https://english.shanghai.gov.cn/en-ScenicSpots/20231205/584672cc6d044eabb5f7f6fc9049a19f.html">Shanghai’s guide to The Bund</a>. The example below compares two properties, not live prices, room views, or availability.
        </p>
      </section>
      <HotelDecisionSample />
      {orderingOpen && (
        <section className={styles.sample} aria-labelledby="hotel-sample-next">
          <h2 id="hotel-sample-next">Want to compare your own hotels?</h2>
          <p>US$9.90 for one comparison. Sign in to send your two hotels and see the delivery time before you decide whether to pay.</p>
          <TravelServiceLink href="/china-travel-cards/hotel" service="hotel" source="hotel_sample" type="offer" className={styles.primary}>Compare my hotels</TravelServiceLink>
        </section>
      )}
    </main>
  );
}
