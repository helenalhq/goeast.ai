-- Apply only to the dedicated Preview project. No backfill; no public exposure.
BEGIN;
CREATE FUNCTION arrival_auto_preview.enqueue_evidence_settlement(order_key uuid, expected_digest text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE
  o arrival_orders.orders%ROWTYPE;
  evidence jsonb;
BEGIN
  SELECT * INTO o FROM arrival_orders.orders WHERE id=order_key FOR UPDATE;
  evidence := o.verified->'arrivalEvidence';
  IF NOT FOUND OR o.state IS DISTINCT FROM 'paid' OR o.product IS DISTINCT FROM 'prod_6mUIh9LkfcmjyuSLmfByO'
    OR o.owner_id::text IS DISTINCT FROM nullif(pg_catalog.current_setting('arrival_auto_preview.qa_buyer',true),'')
    OR o.trip->>'airport' IS DISTINCT FROM 'PVG'
    OR o.transaction_id !~ '^tran_[A-Za-z0-9_]+$' OR o.checkout_id !~ '^ch_[A-Za-z0-9_]+$'
    OR o.paid_at IS NULL OR o.paid_at>o.quote_expires
    OR expected_digest IS NULL OR expected_digest !~ '^[a-f0-9]{64}$'
    OR evidence->>'kind' IS DISTINCT FROM 'arrival-preview-evidence-v1'
    OR evidence->>'orderId' IS DISTINCT FROM o.id::text
    OR evidence->>'ownerId' IS DISTINCT FROM o.owner_id::text
    OR evidence->>'version' IS DISTINCT FROM o.version::text
    OR evidence->>'digest' IS DISTINCT FROM expected_digest
  THEN RETURN false; END IF;
  INSERT INTO arrival_auto_preview.jobs(order_id,owner_id,event_id,paid_at,deadline,qa_trip)
    VALUES(o.id,o.owner_id::text,o.transaction_id,o.paid_at,o.paid_at+interval '30 minutes',
      jsonb_build_object('evidence',evidence,'payment',jsonb_build_object('mode','test','orderId',o.id,
      'checkoutId',o.checkout_id,'transactionId',o.transaction_id,'paidAt',o.paid_at,'evidenceDigest',expected_digest)))
    ON CONFLICT DO NOTHING;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.enqueue_evidence_settlement(uuid,text) FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker;
GRANT EXECUTE ON FUNCTION arrival_auto_preview.enqueue_evidence_settlement(uuid,text) TO goeast_arrival_orders_runtime;
-- Separate watcher: the original synthetic trigger and its grants remain intact.
CREATE FUNCTION arrival_auto_preview.sync_evidence_checkout_probe() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF OLD.checkout_id IS NULL AND NEW.checkout_id~'^ch_[A-Za-z0-9_]+$'
    AND OLD.state='quoted' AND NEW.state='quoted'
    AND NEW.checkout_started_at IS NOT NULL AND NEW.quote_expires>now()
    AND NEW.owner_id::text=nullif(current_setting('arrival_auto_preview.qa_buyer',true),'')
    AND NEW.product='prod_6mUIh9LkfcmjyuSLmfByO' AND NEW.trip->>'airport'='PVG'
    AND NEW.verified->'arrivalEvidence'->>'kind'='arrival-preview-evidence-v1'
    AND NEW.verified->'arrivalEvidence'->>'digest' ~ '^[a-f0-9]{64}$' THEN
    INSERT INTO arrival_auto_preview.checkout_probes VALUES
      (NEW.id,now()+interval '90 seconds',least(NEW.quote_expires+interval '1 hour',now()+interval '24 hours'));
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.sync_evidence_checkout_probe() FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker, goeast_arrival_orders_runtime;
CREATE TRIGGER goeast_preview_evidence_checkout_probe AFTER UPDATE OF checkout_id ON arrival_orders.orders
FOR EACH ROW EXECUTE FUNCTION arrival_auto_preview.sync_evidence_checkout_probe();
COMMIT;
