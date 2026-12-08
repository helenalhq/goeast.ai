# Hotel Decision Card: fenced production candidate

No live settings, merchant product, migrations, real charge, or customer messages are authorized by this document. Preview continues to use its own database and test SKU. Never copy the one-order acceptance grant into Production.

## Release evidence and exact switches

| Gate | How to verify before opening |
|---|---|
| Approved customer scope and price | $9.90 is the tested candidate price, not a release approval. Verify one-time USD SKU, supported service and refund policy, seller support contact, and the actual delivery window at the landing and checkout. No hotel booking or live rate claim. |
| Separate persistence | Create the dedicated non-superuser hotel runtime and apply the reviewed candidate SQL only to the approved GoEast production project. No permissions for ordinary clients and no grants on Arrival or its tables. Validate owner-only report download, session reuse, and new-intake pause. |
| Production mode and merchant binding | Dedicated live product ID, separate API and signed callback credentials, protected database URL, separate internal notification and operator credentials. No Live from Preview or Test from Live. Check price and onetime product with the provider before a new checkout is made. |
| Paid order has an owner | Validate the internal inbox event on the exact live notice subject (no QA subject), give the operator securely injected limited access, and test an independent authenticated aggregate check (hotel orders API `view=health`: unpaid-to-fulfill, oldest paid and still outstanding, missing notice, and blocked payment counts) to catch a missing email. Show qualified coverage and fallback before any payment can be offered. |
| Delivery and exceptions | New signed payment releases only its order and retries on transient storage/notification errors. Verify old checkout, refund/dispute, duplicate events and publication, unclaimed paid order, owner-only download, support and refund escalation. In the pilot, no automated direct buyer email; report status and download are on the order page. |

Deploy dormant before configuration. `HOTEL_LIVE_ENABLED=yes` plus all live-only settings makes the private buyer and webhook flows available. Start with both `HOTEL_LIVE_INTAKE` and `HOTEL_LIVE_OPS_READY` unset; only set both to `yes` once the real release and recipient scope are approved. To pause sales, unset intake first and keep all other settings: existing signed confirmations, unresolved transactions, operator delivery and paid downloads must not stop. Do not publish a link or production claim until it is actually approved and checked.

The operator command defaults to Preview. The future live executor explicitly uses `--live` with only `HOTEL_LIVE_OPERATOR_TOKEN` privately injected into its process. No hardcoded credentials or token in email or command arguments.

Check the authoritative Creem LIVE listing after explicitly confirming the store switch. Preview Beijing/Chengdu or any sandbox is not revenue. Do not use a real charge as a test. While diagnosing a mismatched or refunded payment, don't request a second payment or grant a report manually.
