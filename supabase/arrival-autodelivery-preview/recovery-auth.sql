-- Apply to the existing GoEast Preview project only; no production migration.
BEGIN;
CREATE TABLE arrival_auto_preview.recovery_tokens (
  digest bytea PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
ALTER TABLE arrival_auto_preview.recovery_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON arrival_auto_preview.recovery_tokens FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker;
CREATE FUNCTION arrival_auto_preview.consume_recovery_token(token text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF token IS NULL OR token !~ '^[0-9a-f]{64}$' THEN RETURN false; END IF;
  DELETE FROM arrival_auto_preview.recovery_tokens
   WHERE digest=sha256(convert_to(token,'UTF8')) AND expires_at>clock_timestamp();
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.consume_recovery_token(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION arrival_auto_preview.consume_recovery_token(text) TO goeast_arrival_preview_worker;
COMMIT;
