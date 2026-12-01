# GoEast automatic report recovery (Preview/Test only)

1. An existing paid QA order keeps the authoritative Creem Test transaction. A transient renderer error and a killed function both recover after the existing five-minute fenced lease expires. The existing 30-minute generation deadline is never reset.
2. An independent once-per-minute job in the existing Preview database checks for eligible, settled fictional QA work. It sends a single-use, one-minute token to the exact Preview origin. The database stores only its hash, no customer data in HTTP, and the endpoint can run only the QA worker. Concurrent workers still use the existing job and notice leases.
3. A verified, signed Creem Test refund or dispute is sent to the existing settlement handler. Its exact-transaction revocation removes the queue row and prevents stale workers from publishing. An overdue report is not represented as a refund: this change does not call an unverified API or initiate live financial operations.
4. Acceptance: transient failure without a further payment webhook; permanent failure does not create files or a completion email; actual Creem Test refund removes access for the same order. Release to production is separate.

On Preview only, the recovery endpoint can also pull the Test provider status for a recently settled fixture, at most once per five minutes per job for 24 hours. It revokes only when the provider reports a full refund for the same transaction, provider order, amount and currency. This is a fallback for missing callbacks and does not request a refund.

A timed-out fictional Preview job sends a separate internal QA alert via the scheduled worker. It contains only the order ID, deadline and the next action. It never offers a download, writes a refund or sends a buyer notice. The alert is deduplicated per order, and recent pending alerts retry with the same provider key. The QA recipient is not a production on-call assignment.
