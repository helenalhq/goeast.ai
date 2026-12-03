-- Development contract for the isolated Preview database. Do not install in production.
-- A successful claim is only a no-payment rehearsal. Never use this table as a payable orders ledger.
BEGIN;
DO $scope$
BEGIN
  IF to_regclass('arrival_auto_preview.flightbyte_probe_budget') IS NULL
     OR to_regprocedure('arrival_auto_preview.reserve_flightbyte_probe()') IS NULL
  THEN RAISE EXCEPTION 'Expected the established isolated GoEast Preview database';
  END IF;
END;
$scope$;
CREATE TABLE arrival_auto_preview.draft_quote_claims (
  quote_id uuid PRIMARY KEY,
  buyer_id uuid NOT NULL,
  claimed_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL CHECK (claimed_at < expires_at),
  evidence jsonb NOT NULL
);
ALTER TABLE arrival_auto_preview.draft_quote_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE arrival_auto_preview.draft_quote_claims
  FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_orders_runtime;

CREATE FUNCTION arrival_auto_preview.claim_draft_quote(
  p_quote_id uuid, p_buyer_id uuid, p_expires_at timestamptz, p_evidence jsonb
) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE observed_at timestamptz;
BEGIN
  IF p_quote_id IS NULL OR p_buyer_id IS NULL OR p_expires_at IS NULL OR p_evidence IS NULL
     OR current_setting('arrival_auto_preview.owner', true) IS DISTINCT FROM p_buyer_id::text
     OR jsonb_typeof(p_evidence) <> 'object' OR octet_length(p_evidence::text)>4500
     OR NOT (p_evidence ?& array['airport','terminal','routeId','branch','registryVersion'])
  THEN RETURN false;
  END IF;
  observed_at := clock_timestamp();
  IF p_expires_at <= observed_at OR p_expires_at > observed_at+interval '5 minutes'
  THEN RETURN false;
  END IF;
  INSERT INTO arrival_auto_preview.draft_quote_claims(quote_id,buyer_id,claimed_at,expires_at,evidence)
    VALUES (p_quote_id,p_buyer_id,observed_at,p_expires_at,p_evidence)
    ON CONFLICT (quote_id) DO NOTHING;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.claim_draft_quote(uuid,uuid,timestamptz,jsonb)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION arrival_auto_preview.claim_draft_quote(uuid,uuid,timestamptz,jsonb)
  TO goeast_arrival_orders_runtime;
COMMIT;
