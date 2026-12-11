import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { hotelPublicEntryOpen } from "@/lib/hotel-checkout.mjs";
import { HOTEL_SAMPLE_PATH } from "@/lib/travel-service-discovery";
import HotelDecisionSample from "../../hotel-decision-sample";
import styles from "../../travel-cards.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const publicSample = (await headers()).get("host") === "www.goeast.ai" && process.env.VERCEL_ENV === "production";
  return {
    title: "Andaz Xintiandi vs Hyatt on the Bund | Shanghai Hotel Comparison",
    description: "Compare two Shanghai hotels for the same three-night trip. See when to choose Xintiandi or the Bund, what to check before booking, and the official sources.",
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
        <Link className={`mt-4 ${styles.secondary}`} href="/#airport-arrival">Back to travel choices</Link>
      </header>
      <HotelDecisionSample />
    </main>
  );
}
