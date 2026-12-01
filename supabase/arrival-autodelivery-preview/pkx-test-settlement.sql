-- Preview only. Apply after payment-bridge.sql and payment-poll.sql.
-- No schema/data backfill, no production route and no direct table grants.
BEGIN;
CREATE FUNCTION arrival_auto_preview.is_synthetic_arrival_test_trip(trip jsonb, terminal text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  SELECT coalesce(trip->>'hotel'='GOEAST INTERNAL QA - NOT A CUSTOMER'
    AND ((trip->>'airport'='PVG' AND trip->>'flight'='ZZ0001' AND terminal IN ('T1','T2'))
      OR (trip->>'airport'='PKX' AND trip->>'flight'='ZZ0004' AND terminal='Main terminal')), false)
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.is_synthetic_arrival_test_trip(jsonb,text)
FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker, goeast_arrival_orders_runtime;

CREATE OR REPLACE FUNCTION arrival_auto_preview.sync_qa_settlement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.state IN ('revoked','held') AND OLD.state IN ('paid','ready') THEN
    DELETE FROM arrival_auto_preview.jobs
    WHERE order_id=NEW.id AND event_id=NEW.transaction_id AND owner_id=NEW.owner_id::text;
  ELSIF OLD.state='quoted' AND NEW.state='paid'
    AND OLD.owner_id=NEW.owner_id AND OLD.version=NEW.version
    AND OLD.transaction_id IS NULL AND NEW.checkout_id IS NOT NULL
    AND NEW.checkout_id=OLD.checkout_id
    AND NEW.transaction_id LIKE 'tran\_%' ESCAPE '\'
    AND NEW.provider_order LIKE 'ord\_%' ESCAPE '\'
    AND NEW.paid_at IS NOT NULL
    AND NEW.owner_id::text=nullif(current_setting('arrival_auto_preview.qa_buyer',true),'')
    AND NEW.product='prod_6mUIh9LkfcmjyuSLmfByO'
    AND NEW.verified->>'localTime' ~ '^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$'
    AND arrival_auto_preview.is_synthetic_arrival_test_trip(NEW.trip,NEW.verified->>'terminal') THEN
    INSERT INTO arrival_auto_preview.jobs(order_id,owner_id,event_id,paid_at,deadline,qa_trip)
      VALUES(NEW.id,NEW.owner_id::text,NEW.transaction_id,NEW.paid_at,NEW.paid_at+interval '30 minutes',
        jsonb_build_object('airport',NEW.trip->>'airport','date',NEW.trip->>'date','flight',NEW.trip->>'flight','hotel',NEW.trip->>'hotel',
          'terminal',NEW.verified->>'terminal','localTime',NEW.verified->>'localTime',
          'preferences',coalesce(NEW.trip->'preferences','[]'::jsonb)));
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION arrival_auto_preview.sync_checkout_probe() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF OLD.checkout_id IS NULL AND NEW.checkout_id~'^ch_[A-Za-z0-9]+$'
    AND OLD.state='quoted' AND NEW.state='quoted'
    AND NEW.checkout_started_at IS NOT NULL AND NEW.quote_expires>now()
    AND NEW.owner_id::text=nullif(current_setting('arrival_auto_preview.qa_buyer',true),'')
    AND NEW.product='prod_6mUIh9LkfcmjyuSLmfByO'
    AND NEW.verified->>'localTime' ~ '^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$'
    AND arrival_auto_preview.is_synthetic_arrival_test_trip(NEW.trip,NEW.verified->>'terminal') THEN
    INSERT INTO arrival_auto_preview.checkout_probes VALUES
      (NEW.id,now()+interval '90 seconds',least(NEW.quote_expires+interval '1 hour',now()+interval '24 hours'));
  ELSIF OLD.state='quoted' AND NEW.state<>'quoted' THEN
    DELETE FROM arrival_auto_preview.checkout_probes WHERE order_id=NEW.id;
  END IF;
  RETURN NULL;
END;
$$;

CREATE FUNCTION arrival_auto_preview.daxing_test_job_exists(job uuid, charge text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS (
    SELECT 1 FROM arrival_auto_preview.jobs
    WHERE order_id=job AND event_id=charge
      AND owner_id=nullif(current_setting('arrival_auto_preview.qa_buyer',true),'')
      AND qa_trip->>'airport'='PKX'
  )
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.daxing_test_job_exists(uuid,text)
FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker;
GRANT EXECUTE ON FUNCTION arrival_auto_preview.daxing_test_job_exists(uuid,text) TO goeast_arrival_orders_runtime;
COMMIT;
