-- Preview-only companion to draft-quote-claim.sql. No orders or payments.
BEGIN;
DO $scope$
BEGIN
  IF to_regclass('arrival_auto_preview.flightbyte_probe_budget') IS NULL
     OR to_regclass('arrival_auto_preview.draft_quote_claims') IS NULL
     OR to_regprocedure('arrival_auto_preview.claim_draft_quote(uuid,uuid,timestamptz,jsonb)') IS NULL
  THEN RAISE EXCEPTION 'Expected the established isolated GoEast Preview database';
  END IF;
END;
$scope$;
CREATE OR REPLACE FUNCTION arrival_auto_preview.read_draft_quote_receipt(p_buyer uuid,p_quote uuid)
RETURNS TABLE(quote_id uuid, claimed_at timestamptz, expires_at timestamptz, evidence jsonb)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog AS $$
  SELECT q.quote_id,q.claimed_at,q.expires_at,q.evidence
  FROM arrival_auto_preview.draft_quote_claims AS q
  WHERE p_buyer IS NOT NULL
    AND current_setting('arrival_auto_preview.owner',true)=p_buyer::text
    AND q.buyer_id=p_buyer
    AND (p_quote IS NULL OR q.quote_id=p_quote)
    AND q.claimed_at<=statement_timestamp()
    AND q.claimed_at>statement_timestamp()-interval '24 hours'
  ORDER BY q.claimed_at DESC,q.quote_id DESC LIMIT 1;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.read_draft_quote_receipt(uuid,uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION arrival_auto_preview.read_draft_quote_receipt(uuid,uuid)
  TO goeast_arrival_orders_runtime;
COMMIT;
