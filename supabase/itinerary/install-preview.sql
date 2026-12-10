-- Preview only: project prmwojrejszfdmoqebxb. No real sales, email or checkout here.
-- Also independently confirm the project in the Supabase dashboard before executing.
BEGIN;
DO $scope$
BEGIN
  IF to_regclass('arrival_auto_preview.flightbyte_probe_budget') IS NULL
     OR to_regprocedure('arrival_auto_preview.reserve_flightbyte_probe()') IS NULL
  THEN RAISE EXCEPTION 'Expected the established isolated Preview database';
  END IF;
END;
$scope$;
CREATE SCHEMA itinerary_preview;
REVOKE ALL ON SCHEMA itinerary_preview FROM public, anon, authenticated;
CREATE TABLE itinerary_preview.requests (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  state text NOT NULL CHECK (state IN
    ('submitted','need_info','unavailable','quote_ready','awaiting_simulation','queued','claimed','ready','revoked')),
  -- Preserve the exact, ordered JSON bytes for the evidence fingerprint.
  packet text NOT NULL CHECK (octet_length(packet) <= 256000 AND packet::jsonb->>'id'=id::text),
  pdf bytea CHECK (pdf IS NULL OR octet_length(pdf) <= 2000000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((state='ready') = (pdf IS NOT NULL))
);
ALTER TABLE itinerary_preview.requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON itinerary_preview.requests FROM public, anon, authenticated;
CREATE POLICY preview_runtime ON itinerary_preview.requests TO goeast_arrival_orders_runtime
  USING (true) WITH CHECK (true);
GRANT USAGE ON SCHEMA itinerary_preview TO goeast_arrival_orders_runtime;
GRANT SELECT, INSERT(id, owner_id, state, packet), UPDATE(version, state, packet, pdf, updated_at)
  ON itinerary_preview.requests TO goeast_arrival_orders_runtime;
COMMIT;
