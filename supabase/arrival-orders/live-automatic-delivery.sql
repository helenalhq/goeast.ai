-- Candidate only. Apply after buyer-quote-notice.sql in an authorized isolated acceptance database.
-- Starts disabled: no live product is inserted here. Never populate with the legacy Arrival product.
BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE arrival_orders.live_automatic_offer (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  product text NOT NULL UNIQUE CHECK (product ~ '^prod_[A-Za-z0-9_]{8,120}$' AND product<>'prod_CQaW8e0RVmSiDN67vbxh6'),
  enabled_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
CREATE TABLE arrival_orders.live_automatic_jobs (
  order_id uuid PRIMARY KEY REFERENCES arrival_orders.orders(id),
  order_version integer NOT NULL,
  transaction_id text NOT NULL,
  evidence_digest text NOT NULL CHECK(evidence_digest ~ '^[0-9a-f]{64}$'),
  queued_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  lease uuid,
  lease_until timestamptz,
  finished_at timestamptz,
  CHECK ((lease IS NULL) = (lease_until IS NULL)),
  FOREIGN KEY(order_id, order_version) REFERENCES arrival_orders.orders(id,version)
);
ALTER TABLE arrival_orders.live_automatic_offer ENABLE ROW LEVEL SECURITY;
ALTER TABLE arrival_orders.live_automatic_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE arrival_orders.live_automatic_offer,arrival_orders.live_automatic_jobs
  FROM PUBLIC,anon,authenticated,service_role,goeast_arrival_orders_runtime;

ALTER TABLE arrival_orders.notices DROP CONSTRAINT notices_stage_check;
ALTER TABLE arrival_orders.notices ADD CONSTRAINT notices_stage_check CHECK(stage IN ('quote','paid','buyer_quote','buyer_ready'));

CREATE FUNCTION arrival_orders.enqueue_live_automatic_delivery()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NEW.state='paid' AND OLD.state='quoted'
     AND NEW.paid_at BETWEEN NEW.checkout_started_at AND NEW.quote_expires
     AND NEW.paid_at<NEW.due_at
     AND EXISTS (SELECT 1 FROM arrival_orders.live_automatic_offer a WHERE a.product=NEW.product AND a.enabled_at<=NEW.paid_at)
     AND NEW.verified#>'{automaticDelivery,version}'='1'::jsonb
     AND NEW.verified#>>'{automaticDelivery,evidenceDigest}' ~ '^[0-9a-f]{64}$'
     AND NOT EXISTS (SELECT 1 FROM arrival_orders.blocks b WHERE b.transaction_id=NEW.transaction_id)
  THEN
    INSERT INTO arrival_orders.live_automatic_jobs(order_id,order_version,transaction_id,evidence_digest)
    VALUES(NEW.id,NEW.version,NEW.transaction_id,NEW.verified#>>'{automaticDelivery,evidenceDigest}')
    ON CONFLICT(order_id) DO NOTHING;
  END IF;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION arrival_orders.enqueue_live_automatic_delivery() FROM PUBLIC,anon,authenticated,service_role,goeast_arrival_orders_runtime;
CREATE TRIGGER enqueue_live_automatic_delivery AFTER UPDATE OF state ON arrival_orders.orders
FOR EACH ROW WHEN (OLD.state='quoted' AND NEW.state='paid') EXECUTE FUNCTION arrival_orders.enqueue_live_automatic_delivery();

CREATE FUNCTION arrival_orders.claim_live_automatic_delivery()
RETURNS TABLE(order_id uuid, lease uuid, job jsonb)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
  WITH next AS (
    SELECT j.order_id,o.trip,o.verified,o.paid_at,o.quote_expires,o.due_at FROM arrival_orders.live_automatic_jobs j
    JOIN arrival_orders.orders o ON o.id=j.order_id AND o.version=j.order_version AND o.transaction_id=j.transaction_id
    JOIN arrival_orders.live_automatic_offer a ON a.product=o.product AND a.enabled_at<=o.paid_at
    WHERE o.state='paid' AND j.finished_at IS NULL AND o.due_at>statement_timestamp()
      AND (j.lease_until IS NULL OR j.lease_until<=statement_timestamp())
      AND NOT EXISTS(SELECT 1 FROM arrival_orders.blocks b WHERE b.transaction_id=j.transaction_id)
    ORDER BY o.due_at,j.queued_at,j.order_id LIMIT 1 FOR UPDATE OF j SKIP LOCKED
  )
  UPDATE arrival_orders.live_automatic_jobs j
  SET lease=gen_random_uuid(), lease_until=statement_timestamp()+interval '2 minutes'
  FROM next WHERE j.order_id=next.order_id
  RETURNING j.order_id,j.lease,
    jsonb_build_object('id', j.order_id,'lease',j.lease,'version', j.order_version,
      'trip',next.trip,'verified',next.verified,
      'paid_at',next.paid_at,'quote_expires',next.quote_expires,'due_at',next.due_at)
$$;

CREATE FUNCTION arrival_orders.finish_live_automatic_delivery(
  target uuid, active_lease uuid, packet jsonb, pdf_bytes bytea, png_bytes bytea, actor uuid
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE tx text; o arrival_orders.orders%ROWTYPE; j arrival_orders.live_automatic_jobs%ROWTYPE;
BEGIN
  IF target IS NULL OR active_lease IS NULL OR actor IS NULL OR packet IS NULL
     OR jsonb_typeof(packet)<>'object' OR octet_length(packet::text)>10000
     OR pdf_bytes IS NULL OR NOT (octet_length(pdf_bytes) BETWEEN 8 AND 2000000)
     OR png_bytes IS NULL OR NOT (octet_length(png_bytes) BETWEEN 8 AND 750000)
     OR substring(pdf_bytes from 1 for 5)<>decode('255044462d','hex')
     OR substring(png_bytes from 1 for 8)<>decode('89504e470d0a1a0a','hex')
  THEN RETURN false; END IF;
  SELECT x.transaction_id INTO tx FROM arrival_orders.live_automatic_jobs x WHERE x.order_id=target;
  IF tx IS NULL THEN RETURN false; END IF;
  -- Same transaction lock and ordering as existing signed refund/dispute processing.
  PERFORM pg_advisory_xact_lock(hashtextextended(tx,0));
  SELECT * INTO o FROM arrival_orders.orders WHERE id=target FOR UPDATE;
  SELECT * INTO j FROM arrival_orders.live_automatic_jobs WHERE order_id=target FOR UPDATE;
  IF o.state IS DISTINCT FROM 'paid' OR o.version IS DISTINCT FROM j.order_version OR o.transaction_id IS DISTINCT FROM tx
     OR o.due_at IS NULL OR o.due_at<=clock_timestamp()
     OR j.finished_at IS NOT NULL OR j.lease IS DISTINCT FROM active_lease OR j.lease_until<=clock_timestamp()
     OR o.verified#>>'{automaticDelivery,evidenceDigest}' IS DISTINCT FROM j.evidence_digest
     OR packet->>'evidenceDigest' IS DISTINCT FROM j.evidence_digest
     OR EXISTS(SELECT 1 FROM arrival_orders.blocks b WHERE b.transaction_id=tx)
     OR NOT EXISTS(SELECT 1 FROM arrival_orders.live_automatic_offer a WHERE a.product=o.product AND a.enabled_at<=o.paid_at)
  THEN RETURN false; END IF;
  INSERT INTO arrival_orders.reports(order_id,version,manifest,pdf,png,approved_by)
  VALUES(target,o.version,packet||jsonb_build_object('orderId',target,'version',o.version,'automatic',true),pdf_bytes,png_bytes,actor)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE arrival_orders.orders SET state='ready' WHERE id=target;
  UPDATE arrival_orders.live_automatic_jobs SET finished_at=clock_timestamp(),lease=NULL,lease_until=NULL WHERE order_id=target;
  INSERT INTO arrival_orders.notices(order_id,stage) VALUES(target,'buyer_ready') ON CONFLICT DO NOTHING;
  RETURN true;
END
$$;

CREATE FUNCTION arrival_orders.claimed_ready_recipient(target_id uuid, attempt integer)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT u.email::text
  FROM arrival_orders.notices n
  JOIN arrival_orders.orders o ON o.id=n.order_id
  JOIN arrival_orders.live_automatic_jobs j ON j.order_id=o.id AND j.finished_at IS NOT NULL
  JOIN auth.users u ON u.id=o.owner_id
  WHERE n.order_id=target_id AND n.stage='buyer_ready' AND n.attempts=attempt
    AND n.accepted_at IS NULL AND n.lease_until>statement_timestamp()
    AND o.state='ready' AND NOT EXISTS(SELECT 1 FROM arrival_orders.blocks b WHERE b.transaction_id=o.transaction_id)
    AND u.email_confirmed_at IS NOT NULL AND u.email IS NOT NULL
    AND (u.banned_until IS NULL OR u.banned_until<=statement_timestamp()) AND u.deleted_at IS NULL
$$;

REVOKE ALL ON FUNCTION arrival_orders.claim_live_automatic_delivery(),
  arrival_orders.finish_live_automatic_delivery(uuid,uuid,jsonb,bytea,bytea,uuid),
  arrival_orders.claimed_ready_recipient(uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION arrival_orders.claim_live_automatic_delivery(),
  arrival_orders.finish_live_automatic_delivery(uuid,uuid,jsonb,bytea,bytea,uuid),
  arrival_orders.claimed_ready_recipient(uuid,integer) TO goeast_arrival_orders_runtime;
COMMIT;
