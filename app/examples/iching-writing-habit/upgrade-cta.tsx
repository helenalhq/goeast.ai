import Link from "next/link";

export default function ExampleUpgradeCta() {
  return <section className="mt-10 p-6 rounded-xl border border-sand bg-cream text-center">
    <p className="font-serif text-ink text-lg mb-2">Explore your own question</p>
    <p className="text-sm text-warm mb-4">This historical example is free to read. New philosophy subscriptions are closed; you can still cast the I Ching and use your free AI reading quota.</p>
    <Link href="/consult/iching" className="inline-flex min-h-11 items-center font-semibold text-china-red underline underline-offset-4">Try a free I Ching reading →</Link>
  </section>;
}
