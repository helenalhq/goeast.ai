# GoEast automatic delivery: Preview QA only

The bridge is off by default, including on a new build. It accepts only the
configured QA buyer, the canonical Preview origin and database, and the existing
Creem Test SKU. Only a verified settlement for the dedicated fictional PVG
intake creates a job; no paid rows are backfilled. This is not production
fulfilment and does not certify real city/flight availability.

Deployment order:

1. In project `prmwojrejszfdmoqebxb` only, verify the previously installed
   `arrival_auto_preview.jobs` table and the read-only owner policy. Apply
   `payment-bridge.sql`, then `worker.sql`. Verify the site role still cannot
   directly insert/update/delete jobs. The worker cannot read regular orders or
   customer emails, create jobs, or access production.
2. Provision the Preview worker login through the secret store in that project.
   On a managed runner, use its transaction-pooler URL in
   `ARRIVAL_AUTO_PREVIEW_WORKER_DB_URL`, Node 24, Python with Pillow and ReportLab,
   and DejaVu Sans plus the Noto Sans CJK collection. Configure the existing QA
   mailbox and Preview Resend settings on the worker; do not use customer mail.
3. Run `node scripts/run-arrival-preview-worker.mjs` on a bounded schedule
   (e.g. once per minute). Verify an idle run before enabling the settlement
   flag in Preview/develop and on the worker. Do not put the worker connection
   or the settlement flag in Production.
4. Through the existing QA buyer intake, place one fictional PVG order,
   complete the Creem Test checkout, then verify one paid order, one job,
   the status refresh and two matching private files, another account denied,
   and an actual message in the QA inbox. Provider acceptance is not inbox
   delivery. A repeat invocation must not send again. Verify that revocation
   withdraws the download; a mail already accepted cannot be recalled.
5. To stop, disable the settlement flag and stop the runner. Keep the Preview
   database separate and do not move these migrations or credentials to live.

Full isolated verification: `GOEAST_RUN_REAL_QA_RENDER=1 npm test`.
Without that variable the integration substitutes renderer bytes, so CI does
not require local fonts. Both variants stub the external email provider.

## Native Vercel QA path

The signed canonical Creem Test callback can run the same queue job in the
existing Next.js service. It creates a test-only PDF and Chinese PNG using
bundled subsets (license notices in `lib/arrival-qa-assets`). This path does
not depend on Python or a second server. The separate worker login is still
required, scoped to Preview/develop. The authenticated QA account can check
`/api/arrival-orders/automatic?probe=1` (read-only, no email).
In this Preview-only path, transient worker failures leave the durable job
in the database and return a retryable response to Creem. After provider
retry exhaustion, recovery uses a verified replay or the scoped worker; it
does not claim continuous automatic recovery. Inbox delivery remains distinct
from acceptance by the email provider.
