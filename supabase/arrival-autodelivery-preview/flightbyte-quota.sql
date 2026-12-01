-- Existing GoEast Preview database only. Total allowance: four HTTP calls.
-- Deliberately no auto-renewal, customer data, provider key, or general quota role.
BEGIN;
CREATE TABLE arrival_auto_preview.flightbyte_probe_budget (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  used integer NOT NULL DEFAULT 0 CHECK (used BETWEEN 0 AND 4)
);
INSERT INTO arrival_auto_preview.flightbyte_probe_budget DEFAULT VALUES;
ALTER TABLE arrival_auto_preview.flightbyte_probe_budget ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON arrival_auto_preview.flightbyte_probe_budget FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker;
CREATE FUNCTION arrival_auto_preview.reserve_flightbyte_probe()
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  UPDATE arrival_auto_preview.flightbyte_probe_budget SET used=used+1
   WHERE singleton AND used<4;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.reserve_flightbyte_probe() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION arrival_auto_preview.reserve_flightbyte_probe() TO goeast_arrival_preview_worker;
COMMIT;
