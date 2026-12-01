-- Dedicated Preview only. Apply after payment-bridge.sql. No historical backfill.
BEGIN;
CREATE TABLE arrival_auto_preview.checkout_probes (
  order_id uuid PRIMARY KEY REFERENCES arrival_orders.orders(id) ON DELETE CASCADE,
  next_check timestamptz NOT NULL,
  stop_at timestamptz NOT NULL
);
ALTER TABLE arrival_auto_preview.checkout_probes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON arrival_auto_preview.checkout_probes FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker, goeast_arrival_orders_runtime;

CREATE FUNCTION arrival_auto_preview.sync_checkout_probe() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF OLD.checkout_id IS NULL AND NEW.checkout_id~'^ch_[A-Za-z0-9]+$'
    AND OLD.state='quoted' AND NEW.state='quoted'
    AND NEW.checkout_started_at IS NOT NULL AND NEW.quote_expires>now()
    AND NEW.owner_id::text=nullif(current_setting('arrival_auto_preview.qa_buyer',true),'')
    AND NEW.product='prod_6mUIh9LkfcmjyuSLmfByO'
    AND NEW.verified->>'terminal' IN ('T1','T2')
    AND NEW.verified->>'localTime' ~ '^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$'
    AND NEW.trip->>'airport'='PVG' AND NEW.trip->>'flight'='ZZ0001'
    AND NEW.trip->>'hotel'='GOEAST INTERNAL QA - NOT A CUSTOMER' THEN
    INSERT INTO arrival_auto_preview.checkout_probes VALUES
      (NEW.id,now()+interval '90 seconds',least(NEW.quote_expires+interval '1 hour',now()+interval '24 hours'));
  ELSIF OLD.state='quoted' AND NEW.state<>'quoted' THEN
    DELETE FROM arrival_auto_preview.checkout_probes WHERE order_id=NEW.id;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.sync_checkout_probe() FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker, goeast_arrival_orders_runtime;
CREATE TRIGGER goeast_preview_checkout_probe AFTER UPDATE OF checkout_id,state ON arrival_orders.orders
FOR EACH ROW EXECUTE FUNCTION arrival_auto_preview.sync_checkout_probe();

CREATE FUNCTION arrival_auto_preview.claim_checkout_probe(buyer uuid) RETURNS uuid
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
  WITH candidate AS (
    SELECT p.order_id FROM arrival_auto_preview.checkout_probes p
    JOIN arrival_orders.orders o ON o.id=p.order_id
    WHERE p.next_check<=now() AND p.stop_at>now() AND o.owner_id=buyer AND o.state='quoted'
    ORDER BY p.next_check,p.order_id LIMIT 1 FOR UPDATE OF p SKIP LOCKED
  )
  UPDATE arrival_auto_preview.checkout_probes p SET next_check=now()+interval '5 minutes'
  FROM candidate c WHERE p.order_id=c.order_id RETURNING p.order_id
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.claim_checkout_probe(uuid) FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker;
GRANT EXECUTE ON FUNCTION arrival_auto_preview.claim_checkout_probe(uuid) TO goeast_arrival_orders_runtime;
COMMIT;
