# GoEast itinerary Preview recovery plan

Keep the normal event-to-Emma route. Add a narrow read-only operations summary that distinguishes confirmed paid work from a checkout whose result is unknown. Use the existing temporary Preview operator auth. No report, buyer data, or usable credential in aggregate output.

1. Reproduce a lost callback using the real sandbox handler and a stub Test provider. Add assertions for exact provider evidence before recovery, no recovery by buyer, no send via recovery, race-safe single queue and the original webhook arriving late. Include late settlement and no fulfillment after refund.
2. Add exact authenticate-and-reconcile action to the existing Preview route, and share only the DB settlement compare-and-swap with the signed callback. Recovery uses independent provider GETs and does not send/resend mail, create a checkout, issue refund, or publish a report.
3. Add aggregate read-only health with separate counts for ambiguous checkout creation, unchecked checkout outcome, no accepted notification, accepted notice but unclaimed, overdue, and payment review. Named ages are internal alert thresholds, not checkout restrictions or a commitment.
4. Run targeted tests and full app regression; deploy develop only, with existing synthetic approved-order notice disabled. Use the hosted operator health endpoint without a second payment/mail or modifying data to verify. Describe local abnormal-case proof separately from previously verified hosted normal case.
