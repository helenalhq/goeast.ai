-- Candidate only. Do not apply until the special Test SKU and credentials are verified.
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
-- Keep verified provider IDs and dispatch in the same row as quote and report:
-- one statement commits both payment and the queue, and the unique indexes
-- prevent a provider receipt from funding another order.
ALTER TABLE itinerary_preview.requests DROP CONSTRAINT requests_state_check,
 ADD CONSTRAINT requests_state_check CHECK (state IN (
  'submitted','need_info','unavailable','quote_ready','awaiting_simulation','queued','claimed','ready','revoked',
  'test_creating','test_checkout','test_fulfilling','payment_review')),
 ADD COLUMN test_checkout_id text UNIQUE,
 ADD COLUMN test_transaction_id text UNIQUE,
 ADD COLUMN test_event_id text UNIQUE;
GRANT UPDATE(test_checkout_id,test_transaction_id,test_event_id) ON itinerary_preview.requests TO goeast_itinerary_preview_runtime;
COMMIT;
