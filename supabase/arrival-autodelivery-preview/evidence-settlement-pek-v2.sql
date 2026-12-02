-- GoEast dedicated Preview only; apply after evidence-settlement.sql. No backfill.
BEGIN;
CREATE FUNCTION arrival_auto_preview.evidence_route_supported(trip jsonb, verified jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
  SELECT coalesce(CASE trip->>'airport' WHEN 'PVG' THEN true WHEN 'PEK' THEN
    lower(btrim(trip->>'hotel')) IN ('hilton beijing capital airport','北京首都机场希尔顿酒店')
    AND verified->>'terminal'='T3'
    AND verified->>'localTime'=verified#>>'{arrivalEvidence,facts,localTime}'
    AND verified#>>'{arrivalEvidence,facts,airport}'='PEK'
    AND verified#>>'{arrivalEvidence,facts,terminal}'='T3'
    AND verified#>>'{arrivalEvidence,facts,date}'=trip->>'date'
    AND trip->>'date' IN ('2026-12-03','2026-12-04')
    AND verified#>>'{arrivalEvidence,facts,flight}'=trip->>'flight'
    AND (verified#>>'{arrivalEvidence,facts,localTime}') COLLATE "C"
      ~ '^(07:[3-5][0-9]|(0[89]|1[0-5]):[0-5][0-9]|16:[0-2][0-9])$'
    AND verified#>>'{arrivalEvidence,facts,hotelBranchId}'='hilton-bjscahi'
    AND verified#>>'{arrivalEvidence,facts,cnName}'='北京首都机场希尔顿酒店'
    AND verified#>>'{arrivalEvidence,facts,cnAddress}'='北京市首都机场三号航站楼三经路1号'
    AND verified#>>'{arrivalEvidence,facts,pickupId}'='pek-t3-b1-taxi'
    AND verified#>>'{arrivalEvidence,facts,hotelSource}'='https://www.hilton.com.cn/zh-cn/hotel/Beijing/hilton-beijing-capital-airport-BJSCAHI/maps-directions.html'
    AND verified#>>'{arrivalEvidence,facts,transportSource}'='https://www.bcia.com.cn/czc.html'
  ELSE false END,false)
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.evidence_route_supported(jsonb,jsonb)
  FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker, goeast_arrival_orders_runtime;
GRANT EXECUTE ON FUNCTION arrival_auto_preview.evidence_route_supported(jsonb,jsonb) TO goeast_arrival_orders_runtime;
CREATE OR REPLACE FUNCTION arrival_auto_preview.enqueue_evidence_settlement(order_key uuid, expected_digest text)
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
    OR NOT arrival_auto_preview.evidence_route_supported(o.trip,o.verified)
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
CREATE OR REPLACE FUNCTION arrival_auto_preview.sync_evidence_checkout_probe() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF OLD.checkout_id IS NULL AND NEW.checkout_id~'^ch_[A-Za-z0-9_]+$'
    AND OLD.state='quoted' AND NEW.state='quoted'
    AND NEW.checkout_started_at IS NOT NULL AND NEW.quote_expires>now()
    AND NEW.owner_id::text=nullif(current_setting('arrival_auto_preview.qa_buyer',true),'')
    AND NEW.product='prod_6mUIh9LkfcmjyuSLmfByO' AND arrival_auto_preview.evidence_route_supported(NEW.trip,NEW.verified)
    AND NEW.verified->'arrivalEvidence'->>'kind'='arrival-preview-evidence-v1'
    AND NEW.verified->'arrivalEvidence'->>'digest' ~ '^[a-f0-9]{64}$' THEN
    INSERT INTO arrival_auto_preview.checkout_probes VALUES
      (NEW.id,now()+interval '90 seconds',least(NEW.quote_expires+interval '1 hour',now()+interval '24 hours'));
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.sync_evidence_checkout_probe() FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker, goeast_arrival_orders_runtime;
COMMIT;
