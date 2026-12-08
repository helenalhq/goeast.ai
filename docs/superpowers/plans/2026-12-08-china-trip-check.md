# China Trip Check
1. Add tests for scope, timezone, evidence limits, sample cases, and no-charge behavior. Implement shared deterministic `lib/trip-check.ts`.
2. Create Preview-only page with a public-style fictional example, local form, conservative feasibility result and print view. Never send trip inputs to analytics or take a payment from the prototype.
3. Deploy branch Preview and verify mobile form, sample, validation, and current Arrival Check isolation.
4. Before enabling checkout: extend dated five-city evidence, select a dedicated Creem test SKU (USD 19.90), persist immutable owner-bound quotes, verify signed payment plus amount/currency/product/order binding, test idempotent delivery and offline cards, and verify an end-to-end test checkout. Do not reuse Arrival Check SKU or release an unverified report.
