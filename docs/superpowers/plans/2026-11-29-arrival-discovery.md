# China Arrival Discovery Implementation Plan

> Use the existing Next.js stack and preview deployment to verify the public reading experience.

**Goal:** Give first-time visitors a free, source-backed airport-to-hotel path from the homepage and search.
**Architecture:** One guide hub and five independently useful, static, source-dated city guides; retain the Shanghai product URL as a separate page with free samples. Shared content powers navigation, sitemap and machine-readable discovery. No changes to payments, orders, ads, or databases.
**Tech Stack:** Next.js App Router, Tailwind, existing Vercel deployment.
**Spec:** Home and travel guide link to the China arrival hub; the hub links all five city guides and the Shanghai samples.

- [x] Reproduce missing links/routes with an HTTP contract test.
- [x] Build the homepage feature, hub, and five source-backed airport guides; clarify guide coverage versus order availability.
- [ ] Verify source links, canonical/social metadata, sitemap, preview noindex, mobile and desktop links; run the full suite.
- [ ] Deploy to the develop preview only, verify it, and report production status separately.
