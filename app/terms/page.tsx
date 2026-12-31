import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";

export const metadata: Metadata = {
  title: "Terms of Service — GoEast.ai",
  description:
    "GoEast.ai terms of service: rules and conditions for using our website, AI tools, and subscription services.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: "Terms of Service",
          url: "https://www.goeast.ai/terms",
          description:
            "GoEast.ai terms of service: rules and conditions for using our website, AI tools, and subscription services.",
        }}
      />
      <h1 className="text-3xl font-bold text-ink mb-6">Terms of Service</h1>
      <p className="text-sm text-warm mb-8">Last updated: July 9, 2026</p>

      <div className="prose prose-warm max-w-none prose-headings:text-ink prose-headings:font-semibold prose-a:text-china-red">
        <p>
          These Terms of Service (“Terms”) govern your access to and use of the
          GoEast.ai website, applications, and services (“Services”). By using
          our Services, you agree to these Terms. If you do not agree, please do
          not use our Services.
        </p>

        <h2>1. Use of Services</h2>
        <p>
          GoEast.ai provides AI-powered tools, articles, and guides related to
          Chinese philosophy, China travel, and daily life in China. You may use
          our Services for personal, non-commercial purposes unless you have a
          paid subscription that permits otherwise.
        </p>

        <h2>2. Accounts</h2>
        <p>
          To access certain features, you may need to create an account. You are
          responsible for maintaining the confidentiality of your account
          credentials and for all activities that occur under your account.
        </p>

        <h2>3. Subscriptions and Payments</h2>
        <p>
          Some features require a paid subscription. Payments are processed by
          Creem. By subscribing, you agree to Creem’s terms and conditions.
          Subscriptions automatically renew unless cancelled before the renewal
          date.
        </p>

        <h2>4. Cancellation and Refunds</h2>
        <p>
          You may cancel your subscription at any time from your account page.
          Cancellation will take effect at the end of the current billing
          period. Refunds are provided at our sole discretion, unless required
          by applicable law.
        </p>

        <h3 id="shanghai-arrival-check">GoEast Arrival Check</h3>
        <p>
          The GoEast Arrival Check is a one-time purchase, not a subscription.
          There is no charge to submit an itinerary. If we can prepare your
          report, your order page shows the price and delivery deadline before
          you decide whether to pay through Creem. Sign in to the same GoEast
          account to get the report and offline address card.
        </p>
        <p>
          If we miss the agreed deadline or the report materially differs from
          the confirmed itinerary, contact{" "}
          <a href="mailto:help@goeast.ai">help@goeast.ai</a> with your order
          reference so we can correct the issue or arrange a refund through
          Creem. Your statutory rights are unaffected. The report is travel
          information, not a booking or a guarantee of a transport service.
        </p>

        <h3 id="china-itinerary-review">GoEast China Itinerary Review</h3>
        <p>
          Itinerary Review is a one-time service, not a subscription. It is free
          to submit a trip. If we can review it, your offer shows the price, scope,
          and delivery deadline before you choose whether to pay through Creem.
          Sign in to the same GoEast account to download your report.
        </p>
        <p>
          If we miss the agreed deadline or the report materially differs from your
          accepted offer, contact <a href="mailto:help@goeast.ai">help@goeast.ai</a> with
          your order reference so we can correct it or arrange a refund through Creem.
          Your statutory rights are unaffected. We do not book travel or guarantee
          future schedules, inventory, or boarding.
        </p>

        <h3 id="airport-rail-backup-kit">China Airport &amp; Rail Backup Kit</h3>
        <p>
          The toolkit is a one-time digital PDF purchase, not a subscription, booking
          service or guarantee of a connection. The full edition contains 17 pages
          for offline use; the three-page sample is available without payment.
          The product page shows the price and Creem displays applicable taxes at
          checkout. No GoEast account is required.
        </p>
        <p>
          Save the complete file after payment confirmation in the same browser.
          For later access, use your purchase email with Creem's order-access
          service. If you have paid and cannot access the file, contact{" "}
          <a href="mailto:help@goeast.ai">help@goeast.ai</a> with your order reference
          and purchase email before paying again. We will investigate the delivery
          problem and resolve it or arrange an appropriate refund through Creem.
          Your statutory rights are unaffected.
        </p>

        <h2>5. Intellectual Property</h2>
        <p>
          All content, trademarks, logos, and materials on GoEast.ai are owned
          by or licensed to us. You may not reproduce, distribute, modify, or
          create derivative works without our prior written permission.
        </p>

        <h2>6. User Content</h2>
        <p>
          If you submit content to us (such as feedback, skill submissions, or
          comments), you grant us a worldwide, non-exclusive, royalty-free
          license to use, display, and distribute that content in connection
          with our Services.
        </p>

        <h2>7. Prohibited Conduct</h2>
        <p>You agree not to:</p>
        <ul>
          <li>Use our Services for illegal or unauthorized purposes</li>
          <li>Attempt to disrupt or interfere with our Services</li>
          <li>Scrape, crawl, or automate access to our content in abusive ways</li>
          <li>Impersonate another person or entity</li>
        </ul>

        <h2>8. Disclaimer of Warranties</h2>
        <p>
          Our Services are provided “as is” without warranties of any kind. We
          do not guarantee that the content is accurate, complete, or suitable
          for your specific situation. AI-generated content may contain errors
          or outdated information.
        </p>

        <h2>9. Limitation of Liability</h2>
        <p>
          To the maximum extent permitted by law, GoEast.ai and its team will
          not be liable for any indirect, incidental, or consequential damages
          arising out of your use of our Services.
        </p>

        <h2>10. Changes to These Terms</h2>
        <p>
          We may update these Terms from time to time. Continued use of our
          Services after changes means you accept the updated Terms.
        </p>

        <h2>11. Governing Law</h2>
        <p>
          These Terms are governed by the laws of the jurisdiction where
          GoEast.ai operates, without regard to conflict of law principles.
        </p>

        <h2>12. Contact Us</h2>
        <p>
          If you have questions about these Terms, please contact us at{" "}
          <a href="mailto:helena.liuhanqing@gmail.com">helena.liuhanqing@gmail.com</a>.
        </p>
      </div>
    </div>
  );
}
