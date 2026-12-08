# Hotel card live candidate

Goal: land the code needed for a paid hotel card without switching on real checkout.
Keep the proven Preview sandbox and existing Arrival product unchanged. Use an isolated candidate branch. Prod binds a distinct SKU, signed callback, current GoEast session, limited database role, and separate internal alert. All live routes refuse use without explicit configuration; new intake additionally requires confirmed operations readiness. Disabling intake must not invalidate existing paid downloads, refund controls or recording an existing checkout. Validate with synthetic payment/alert/PDF tests only.
