-- Existing rows and permissions are unchanged. Deploy schema before enabling five-city intake.
BEGIN;
SET LOCAL lock_timeout = '3s';
DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'arrival_orders.orders'::regclass AND conname = 'orders_trip_supported_airport'
  ) THEN
    ALTER TABLE arrival_orders.orders ADD CONSTRAINT orders_trip_supported_airport
      CHECK ((jsonb_typeof(trip) = 'object'
        AND trip->>'airport' IN ('PVG','SHA','PEK','PKX','CAN','CKG','TFU','CTU')) IS TRUE);
  END IF;
END
$migration$;
ALTER TABLE arrival_orders.orders DROP CONSTRAINT IF EXISTS orders_trip_check;
COMMIT;
