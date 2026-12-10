import type { Metadata } from "next";
import Link from "next/link";
import HotelDecisionSample from "../../hotel-decision-sample";
import styles from "../../travel-cards.module.css";

export const metadata: Metadata = {
  title: "Sample Hotel Decision Card | GoEast",
  description: "See how GoEast compares two Shanghai hotels against the same itinerary, with a recommendation, trade-offs, and sources.",
  robots: { index: false, follow: false },
};

export default function HotelDecisionSamplePage() {
  return (
    <main className={styles.page}>
      <header className={styles.hero}>
        <p className={styles.kicker}>GOEAST / HOTEL DECISION CARD</p>
        <h1>See how we compare two hotels.</h1>
        <p>A worked Shanghai example with a clear pick, when the other hotel makes sense, and what to confirm before booking.</p>
        <p className={`mt-3 ${styles.note}`}>Free sample. No sign-in needed. New orders are not open.</p>
        <Link className={`mt-4 ${styles.secondary}`} href="/#airport-arrival">Back to travel choices</Link>
      </header>
      <HotelDecisionSample />
    </main>
  );
}
