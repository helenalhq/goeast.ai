-- Apply after notice-retry.sql, before enabling the buyer quote code.
BEGIN;
ALTER TABLE arrival_orders.notices DROP CONSTRAINT notices_stage_check;
ALTER TABLE arrival_orders.notices ADD CONSTRAINT notices_stage_check
  CHECK (stage IN ('quote','paid','buyer_quote'));

-- The runtime can resolve only the verified owner mailbox of an eligible,
-- currently claimed quote. No general read grant on auth.users.
CREATE FUNCTION arrival_orders.claimed_quote_recipient(target_id uuid, attempt integer)
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
AS $$
  SELECT u.email::text
  FROM arrival_orders.notices n
  JOIN arrival_orders.orders o ON o.id=n.order_id
  JOIN auth.users u ON u.id=o.owner_id
  WHERE n.order_id=target_id AND n.stage='buyer_quote' AND n.attempts=attempt
    AND n.accepted_at IS NULL AND n.lease_until>now()
    AND o.state='quoted' AND o.quote_expires>now()
    AND NOT (coalesce(o.trip->>'flight','')='ZZ0001'
             AND coalesce(o.trip->>'hotel','')='GOEAST INTERNAL QA - NOT A CUSTOMER')
    AND u.email_confirmed_at IS NOT NULL AND u.email IS NOT NULL
    AND (u.banned_until IS NULL OR u.banned_until <= now())
    AND u.deleted_at IS NULL;
$$;
REVOKE ALL ON FUNCTION arrival_orders.claimed_quote_recipient(uuid,integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION arrival_orders.claimed_quote_recipient(uuid,integer) TO goeast_arrival_orders_runtime;
COMMIT;
