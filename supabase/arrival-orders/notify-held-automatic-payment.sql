-- Apply after live-automatic-delivery.sql. No existing order is modified.
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE arrival_orders.notices DROP CONSTRAINT notices_stage_check;
ALTER TABLE arrival_orders.notices ADD CONSTRAINT notices_stage_check
  CHECK (stage IN ('quote','paid','buyer_quote','buyer_ready','paid_held'));

CREATE OR REPLACE FUNCTION arrival_orders.queue_held_automatic_payment_notice()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF OLD.state <> 'held' AND NEW.state='held' AND NEW.transaction_id IS NOT NULL
     AND NEW.paid_at IS NOT NULL AND NEW.gross IS NOT NULL AND NEW.provider_order IS NOT NULL
     AND NEW.product <> 'prod_CQaW8e0RVmSiDN67vbxh6'
     AND NEW.verified#>'{automaticDelivery,version}'='1'::jsonb
     AND NEW.verified#>>'{automaticDelivery,evidenceDigest}' ~ '^[0-9a-f]{64}$'
     AND NOT EXISTS (SELECT 1 FROM arrival_orders.blocks b WHERE b.transaction_id=NEW.transaction_id)
  THEN
    INSERT INTO arrival_orders.notices(order_id,stage) VALUES(NEW.id,'paid_held') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER IF EXISTS arrival_held_automatic_payment_notice ON arrival_orders.orders;
CREATE TRIGGER arrival_held_automatic_payment_notice AFTER UPDATE OF state ON arrival_orders.orders
  FOR EACH ROW WHEN (NEW.state='held')
  EXECUTE FUNCTION arrival_orders.queue_held_automatic_payment_notice();
REVOKE ALL ON FUNCTION arrival_orders.queue_held_automatic_payment_notice() FROM PUBLIC,anon,authenticated,service_role,goeast_arrival_orders_runtime;
COMMIT;
