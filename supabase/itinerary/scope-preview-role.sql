-- Existing isolated Preview only. First provision the restricted
-- goeast_itinerary_preview_runtime login with a secret outside version control.
BEGIN;
DO $scope$
BEGIN
  IF to_regclass('arrival_auto_preview.flightbyte_probe_budget') IS NULL
     OR to_regprocedure('arrival_auto_preview.reserve_flightbyte_probe()') IS NULL
     OR to_regclass('itinerary_preview.requests') IS NULL
  THEN RAISE EXCEPTION 'Expected the established isolated Preview database';
  END IF;
END;
$scope$;
GRANT USAGE ON SCHEMA itinerary_preview TO goeast_itinerary_preview_runtime;
CREATE POLICY itinerary_only_runtime ON itinerary_preview.requests TO goeast_itinerary_preview_runtime
  USING (true) WITH CHECK (true);
GRANT SELECT, INSERT(id, owner_id, state, packet), UPDATE(version, state, packet, pdf, updated_at)
  ON itinerary_preview.requests TO goeast_itinerary_preview_runtime;
REVOKE ALL ON itinerary_preview.requests FROM goeast_arrival_orders_runtime;
REVOKE USAGE ON SCHEMA itinerary_preview FROM goeast_arrival_orders_runtime;
DROP POLICY preview_runtime ON itinerary_preview.requests;
COMMIT;
