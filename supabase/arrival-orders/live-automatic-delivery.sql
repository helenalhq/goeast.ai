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

-- No implicit reset or fallback to paid calls. An authorized administrator may
-- install a new window only after verifying the provider's remaining allowance.
CREATE TABLE arrival_orders.live_flightbyte_allowance (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  call_limit integer NOT NULL CHECK(call_limit BETWEEN 0 AND 10000),
  calls_used integer NOT NULL DEFAULT 0 CHECK(calls_used BETWEEN 0 AND call_limit),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK(ends_at>starts_at)
);
ALTER TABLE arrival_orders.live_flightbyte_allowance ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE arrival_orders.live_flightbyte_allowance FROM PUBLIC,anon,authenticated,service_role,goeast_arrival_orders_runtime;
CREATE FUNCTION arrival_orders.reserve_live_flightbyte()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  UPDATE arrival_orders.live_flightbyte_allowance
    SET calls_used=calls_used+1
    WHERE starts_at<=clock_timestamp() AND ends_at>clock_timestamp() AND calls_used<call_limit;
  RETURN FOUND;
END
$$;
REVOKE ALL ON FUNCTION arrival_orders.reserve_live_flightbyte() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION arrival_orders.reserve_live_flightbyte() TO goeast_arrival_orders_runtime;

CREATE TABLE arrival_orders.live_automatic_runner_health (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  registry_digest text NOT NULL CHECK(registry_digest ~ '^[0-9a-f]{64}$'),
  checked_at timestamptz NOT NULL DEFAULT statement_timestamp()
);
ALTER TABLE arrival_orders.live_automatic_runner_health ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE arrival_orders.live_automatic_runner_health FROM PUBLIC,anon,authenticated,service_role,goeast_arrival_orders_runtime;
CREATE FUNCTION arrival_orders.observe_live_automatic_worker(active_registry text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
  INSERT INTO arrival_orders.live_automatic_runner_health(singleton,registry_digest,checked_at)
  VALUES(true,active_registry,statement_timestamp())
  ON CONFLICT(singleton) DO UPDATE SET registry_digest=excluded.registry_digest,checked_at=excluded.checked_at
$$;
CREATE FUNCTION arrival_orders.live_automatic_release_readiness(active_registry text DEFAULT NULL)
RETURNS TABLE(offer_ready boolean,quota_ready boolean,worker_ready boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT
    EXISTS(SELECT 1 FROM arrival_orders.live_automatic_offer WHERE enabled_at<=statement_timestamp()),
    EXISTS(SELECT 1 FROM arrival_orders.live_flightbyte_allowance
      WHERE starts_at<=statement_timestamp() AND ends_at>statement_timestamp() AND call_limit-calls_used>=2),
    EXISTS(SELECT 1 FROM arrival_orders.live_automatic_runner_health WHERE checked_at>statement_timestamp()-interval '3 minutes'
      AND (active_registry IS NULL OR registry_digest=active_registry))
$$;
REVOKE ALL ON FUNCTION arrival_orders.observe_live_automatic_worker(text), arrival_orders.live_automatic_release_readiness(text)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION arrival_orders.observe_live_automatic_worker(text), arrival_orders.live_automatic_release_readiness(text)
  TO goeast_arrival_orders_runtime;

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

-- Consult a single durable product installation; no general read of the allowlist.
CREATE FUNCTION arrival_orders.live_automatic_payment_allowed(target uuid, selected_product text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT EXISTS(
    SELECT 1 FROM arrival_orders.orders o
    JOIN arrival_orders.live_automatic_offer a ON a.product=o.product
    WHERE o.id=target AND o.product=selected_product AND a.enabled_at<=statement_timestamp()
      AND o.state='quoted' AND o.checkout_id IS NOT NULL
      AND o.verified#>'{automaticDelivery,version}'='1'::jsonb
      AND o.verified#>>'{automaticDelivery,evidenceDigest}' ~ '^[0-9a-f]{64}$'
  )
$$;
REVOKE ALL ON FUNCTION arrival_orders.live_automatic_payment_allowed(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION arrival_orders.live_automatic_payment_allowed(uuid,text) TO goeast_arrival_orders_runtime;

CREATE FUNCTION arrival_orders.issue_live_automatic_quote(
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
REVOKE ALL ON FUNCTION arrival_orders.issue_live_automatic_quote(uuid,uuid,uuid,jsonb,jsonb,timestamptz,timestamptz)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION arrival_orders.issue_live_automatic_quote(uuid,uuid,uuid,jsonb,jsonb,timestamptz,timestamptz)
  TO goeast_arrival_orders_runtime;

CREATE FUNCTION arrival_orders.reserve_live_automatic_checkout(buyer uuid, target uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o arrival_orders.orders%ROWTYPE; pending boolean;
BEGIN
  SELECT x.* INTO o FROM arrival_orders.orders x
  WHERE x.id=target AND x.owner_id=buyer AND x.state='quoted'
    AND x.quote_expires>clock_timestamp()
    AND x.verified#>'{automaticDelivery,version}'='1'::jsonb
    AND x.verified#>>'{automaticDelivery,evidenceDigest}' ~ '^[0-9a-f]{64}$'
  FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  PERFORM 1 FROM arrival_orders.live_automatic_offer a
    WHERE a.product=o.product AND a.enabled_at<=clock_timestamp() FOR KEY SHARE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  pending:=o.checkout_started_at IS NOT NULL AND o.checkout_id IS NULL;
  IF o.checkout_started_at IS NULL THEN
    IF o.quote_expires<=clock_timestamp()+interval '15 seconds' THEN RETURN NULL; END IF;
    UPDATE arrival_orders.orders SET checkout_started_at=clock_timestamp() WHERE id=target;
  END IF;
  RETURN jsonb_build_object('id',o.id,'version',o.version,'product',o.product,'checkout_pending',pending,
    'checkout_id',o.checkout_id,'checkout_url',o.checkout_url);
END
$$;
CREATE FUNCTION arrival_orders.bind_live_automatic_checkout(buyer uuid,target uuid, merchant_checkout text, merchant_url text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE expiry timestamptz;
BEGIN
  IF merchant_checkout IS NULL OR merchant_checkout !~ '^ch_[A-Za-z0-9_]{1,117}$' OR merchant_url IS NULL
  THEN RETURN false; END IF;
  UPDATE arrival_orders.orders o SET checkout_id=merchant_checkout, checkout_url=merchant_url
  WHERE o.id=target AND o.owner_id=buyer AND o.state='quoted' AND o.checkout_started_at IS NOT NULL AND o.checkout_id IS NULL
    AND o.verified#>'{automaticDelivery,version}'='1'::jsonb
    AND (merchant_url='https://checkout.creem.io/'||merchant_checkout
      OR merchant_url='https://www.creem.io/checkout/'||o.product||'/'||merchant_checkout)
    AND EXISTS(SELECT 1 FROM arrival_orders.live_automatic_offer a WHERE a.product=o.product AND a.enabled_at<=o.checkout_started_at)
  RETURNING o.quote_expires INTO expiry;
  RETURN FOUND AND expiry>clock_timestamp();
END
$$;
REVOKE ALL ON FUNCTION arrival_orders.reserve_live_automatic_checkout(uuid,uuid),
  arrival_orders.bind_live_automatic_checkout(uuid,uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION arrival_orders.reserve_live_automatic_checkout(uuid,uuid),
  arrival_orders.bind_live_automatic_checkout(uuid,uuid,text,text) TO goeast_arrival_orders_runtime;

-- Reserve one previously bound checkout per tick for independent provider
-- readback if the signed callback did not arrive. Never create a new checkout.
ALTER TABLE arrival_orders.orders ADD COLUMN next_automatic_payment_probe_at timestamptz;
CREATE FUNCTION arrival_orders.claim_live_automatic_payment_probe()
RETURNS TABLE(order_id uuid, checkout_id text) LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
  WITH next AS (
    SELECT o.id FROM arrival_orders.orders o JOIN arrival_orders.live_automatic_offer a ON a.product=o.product
    WHERE o.state='quoted' AND o.checkout_id IS NOT NULL AND o.transaction_id IS NULL
      AND o.checkout_started_at BETWEEN statement_timestamp()-interval '24 hours' AND statement_timestamp()-interval '1 minute'
      AND a.enabled_at<=o.checkout_started_at
      AND (o.next_automatic_payment_probe_at IS NULL OR o.next_automatic_payment_probe_at<=statement_timestamp())
      AND o.verified#>'{automaticDelivery,version}'='1'::jsonb
      AND o.verified#>>'{automaticDelivery,evidenceDigest}' ~ '^[0-9a-f]{64}$'
    ORDER BY coalesce(o.next_automatic_payment_probe_at,o.checkout_started_at),o.id LIMIT 1
    FOR UPDATE OF o SKIP LOCKED
  )
  UPDATE arrival_orders.orders o SET next_automatic_payment_probe_at=statement_timestamp()+interval '2 minutes'
  FROM next WHERE o.id=next.id RETURNING o.id,o.checkout_id
$$;
REVOKE ALL ON FUNCTION arrival_orders.claim_live_automatic_payment_probe() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION arrival_orders.claim_live_automatic_payment_probe() TO goeast_arrival_orders_runtime;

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

-- Do not strand a charged order if fulfillment repeatedly times out or loses its worker.
-- No refund is issued here; the exact recorded transaction remains available to the existing support/refund flow.
CREATE FUNCTION arrival_orders.sweep_expired_live_automatic_delivery()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE candidate record; updated integer:=0;
BEGIN
  FOR candidate IN
    SELECT j.order_id,j.transaction_id FROM arrival_orders.live_automatic_jobs j
    JOIN arrival_orders.orders o ON o.id=j.order_id AND o.transaction_id=j.transaction_id
    WHERE j.finished_at IS NULL AND o.state='paid' AND o.due_at<=statement_timestamp()
    ORDER BY o.due_at,j.order_id LIMIT 10
  LOOP
    IF NOT pg_try_advisory_xact_lock(hashtextextended(candidate.transaction_id,0)) THEN CONTINUE; END IF;
    UPDATE arrival_orders.orders o SET state='held'
      WHERE o.id=candidate.order_id AND o.transaction_id=candidate.transaction_id AND o.state='paid'
        AND o.due_at<=clock_timestamp()
        AND NOT EXISTS(SELECT 1 FROM arrival_orders.blocks b WHERE b.transaction_id=o.transaction_id);
    IF FOUND THEN
      UPDATE arrival_orders.live_automatic_jobs j SET lease=NULL,lease_until=NULL WHERE j.order_id=candidate.order_id;
      updated:=updated+1;
    END IF;
  END LOOP;
  RETURN updated;
END
$$;
REVOKE ALL ON FUNCTION arrival_orders.sweep_expired_live_automatic_delivery() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION arrival_orders.sweep_expired_live_automatic_delivery() TO goeast_arrival_orders_runtime;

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
