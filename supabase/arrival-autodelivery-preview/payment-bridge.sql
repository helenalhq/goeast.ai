-- Dedicated GoEast Preview project only. Requires install.sql and reader.sql.
-- No existing rows are replayed; no direct table privileges are granted.
BEGIN;
ALTER TABLE arrival_auto_preview.jobs
  ADD COLUMN qa_trip jsonb,
  ADD COLUMN notice_first_attempt timestamptz,
  ADD COLUMN notice_retry_after timestamptz,
  ADD COLUMN notice_token uuid,
  ADD COLUMN notice_receipt uuid,
  ADD COLUMN notice_accepted_at timestamptz,
  ADD CONSTRAINT preview_notice_receipt_and_time CHECK ((notice_receipt IS NULL) = (notice_accepted_at IS NULL));
CREATE FUNCTION arrival_auto_preview.sync_qa_settlement() RETURNS trigger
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
    AND NEW.verified->>'terminal' IN ('T1','T2')
    AND NEW.verified->>'localTime' ~ '^(0[0-9]|1[0-9]|2[0-3]):[0-5][0-9]$'
    AND NEW.trip->>'airport'='PVG'
    AND NEW.trip->>'flight'='ZZ0001'
    AND NEW.trip->>'hotel'='GOEAST INTERNAL QA - NOT A CUSTOMER' THEN
    INSERT INTO arrival_auto_preview.jobs(order_id,owner_id,event_id,paid_at,deadline,qa_trip)
      VALUES(NEW.id,NEW.owner_id::text,NEW.transaction_id,NEW.paid_at,NEW.paid_at+interval '30 minutes',
        jsonb_build_object('date',NEW.trip->>'date','flight',NEW.trip->>'flight','hotel',NEW.trip->>'hotel',
          'terminal',NEW.verified->>'terminal','localTime',NEW.verified->>'localTime',
          'preferences',coalesce(NEW.trip->'preferences','[]'::jsonb)));
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.sync_qa_settlement() FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_orders_runtime;
CREATE TRIGGER goeast_preview_qa_settlement AFTER UPDATE OF state ON arrival_orders.orders
FOR EACH ROW WHEN (OLD.state IS DISTINCT FROM NEW.state)
EXECUTE FUNCTION arrival_auto_preview.sync_qa_settlement();
COMMIT;
