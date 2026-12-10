-- Guard by exact deployed service markers. Separately confirm the project ID
-- in the dashboard. Never run in or pointed at the independent Preview project.
BEGIN;
DO $scope$
BEGIN
 IF to_regclass('travel_cards.hotel_requests') IS NULL
    OR to_regclass('travel_cards.hotel_payments') IS NULL
    OR to_regclass('arrival_auto_preview.flightbyte_probe_budget') IS NOT NULL
 THEN RAISE EXCEPTION 'Expected the established GoEast production project'; END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='goeast_itinerary_live_runtime'
    AND rolcanlogin AND NOT rolsuper AND NOT rolbypassrls AND NOT rolcreaterole AND NOT rolcreatedb)
 THEN RAISE EXCEPTION 'Expected the restricted itinerary runtime role'; END IF;
END;
$scope$;

CREATE SCHEMA itinerary_live;
REVOKE ALL ON SCHEMA itinerary_live FROM public, anon, authenticated;
CREATE TABLE itinerary_live.requests (
 id uuid PRIMARY KEY,
 owner_id uuid NOT NULL,
 version integer NOT NULL DEFAULT 1 CHECK (version>0),
 state text NOT NULL CHECK(state in ('submitted','need_info','unavailable','quote_ready','queued','claimed','ready','test_creating','test_checkout','payment_review')),
 packet text NOT NULL CHECK(octet_length(packet)<=256000 AND packet::jsonb->>'id'=id::text),
 pdf bytea CHECK(pdf IS NULL OR octet_length(pdf)<=2000000),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 test_checkout_id text UNIQUE,
 test_transaction_id text UNIQUE,
 test_event_id text UNIQUE,
 CHECK ((state='ready')=(pdf IS NOT NULL))
);
CREATE INDEX itinerary_live_owner on itinerary_live.requests(owner_id,created_at desc);
CREATE INDEX itinerary_live_queue on itinerary_live.requests(state,created_at);
ALTER TABLE itinerary_live.requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON itinerary_live.requests FROM public, anon, authenticated;
CREATE POLICY only_itinerary_runtime ON itinerary_live.requests TO goeast_itinerary_live_runtime USING(true) WITH CHECK(true);
GRANT USAGE ON SCHEMA itinerary_live TO goeast_itinerary_live_runtime;
GRANT SELECT,INSERT(id,owner_id,state,packet),
 UPDATE(version,state,packet,pdf,updated_at,test_checkout_id,test_transaction_id,test_event_id)
 ON itinerary_live.requests TO goeast_itinerary_live_runtime;
COMMIT;
