-- Existing installations: apply before deploying the compatible app version.
-- No table, payment state, ownership, or existing quote deadline is changed.
BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE OR REPLACE FUNCTION arrival_orders.issue_live_automatic_quote(
  quote_id uuid, buyer uuid, attempt uuid, travel jsonb, proof jsonb, cutoff timestamptz, deadline timestamptz
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE merchant text; existing arrival_orders.orders%ROWTYPE; moment timestamptz;
BEGIN
  IF quote_id IS NULL OR buyer IS NULL OR attempt IS NULL OR travel IS NULL OR proof IS NULL
     OR jsonb_typeof(travel)<>'object' OR jsonb_typeof(proof)<>'object'
     OR octet_length(travel::text)>2500 OR octet_length(proof::text)>9000
     OR NOT ((proof#>'{automaticDelivery,version}'='1'::jsonb
         AND proof#>>'{automaticDelivery,evidenceDigest}' ~ '^[0-9a-f]{64}$'
         AND proof#>>'{automaticDelivery,evidence,airport}'=travel->>'airport'
         AND proof#>>'{automaticDelivery,evidence,date}'=travel->>'date'
         AND proof#>>'{automaticDelivery,evidence,flight}'=travel->>'flight'
         AND proof#>>'{automaticDelivery,evidence,terminal}'=proof->>'terminal'
         AND proof#>>'{automaticDelivery,evidence,localTime}'=proof->>'localTime') IS TRUE)
  THEN RETURN NULL; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('arrival-owner:'||buyer::text,0));
  moment:=clock_timestamp();
  IF NOT ((cutoff>moment AND cutoff<=moment+interval '8 minutes' AND deadline>=cutoff+interval '2 minutes'
    AND deadline<=moment+interval '10 minutes') IS TRUE) THEN RETURN NULL; END IF;
  SELECT a.product INTO merchant FROM arrival_orders.live_automatic_offer a
    WHERE a.enabled_at<=moment FOR KEY SHARE;
  IF merchant IS NULL THEN RETURN NULL; END IF;
  SELECT * INTO existing FROM arrival_orders.orders o WHERE o.owner_id=buyer AND o.intake_attempt=attempt;
  IF FOUND THEN
    IF existing.product=merchant AND existing.trip=travel AND existing.state='quoted' AND existing.quote_expires>moment
    THEN RETURN existing.id; END IF;
    RETURN NULL;
  END IF;
  IF (SELECT count(*) FROM arrival_orders.orders o WHERE o.owner_id=buyer AND o.created_at>moment-interval '24 hours')>=5
  THEN RETURN NULL; END IF;
  INSERT INTO arrival_orders.orders(id,owner_id,trip,product,subtotal,currency,terms_version,intake_attempt,
    state,verified,quote_expires,due_at)
  VALUES(quote_id,buyer,travel,merchant,1290,'USD','arrival-terms-v1',attempt,'quoted',proof,cutoff,deadline);
  RETURN quote_id;
END
$$;
COMMIT;
