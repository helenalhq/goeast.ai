-- Apply only to verified GoEast Preview after the canonical deployment and recovery-auth.sql.
-- Requires pg_cron, pg_net and refund-poll-auth.sql. payment-poll.sql enables checkout recovery. Remove with SELECT cron.unschedule('goeast-arrival-qa-recovery').
BEGIN;
CREATE OR REPLACE FUNCTION arrival_auto_preview.kick_recovery()
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE
  t timestamptz:=clock_timestamp();
  token text;
  probe_due boolean:=false;
BEGIN
  DELETE FROM arrival_auto_preview.recovery_tokens WHERE expires_at<=t;
  IF to_regclass('arrival_auto_preview.checkout_probes') IS NOT NULL THEN
    DELETE FROM arrival_auto_preview.checkout_probes WHERE stop_at<=t;
    SELECT EXISTS(SELECT 1 FROM arrival_auto_preview.checkout_probes WHERE next_check<=t AND stop_at>t) INTO probe_due;
  END IF;
  IF NOT probe_due AND NOT EXISTS (
    SELECT 1 FROM arrival_auto_preview.jobs
    WHERE qa_trip IS NOT NULL AND left(event_id,5)='tran_'
      AND ((state='generating' AND paid_at<=t AND
             (deadline<=t OR lease_until IS NULL OR lease_until<=t))
        OR (event_id~'^tran_[A-Za-z0-9]+$' AND paid_at>t-interval '24 hours'
          AND (refund_checked_at IS NULL OR refund_checked_at<=t-interval '5 minutes'))
        OR ((state='completed' OR (state='timed_out' AND deadline<=t AND deadline>t-interval '20 hours'))
          AND notice_receipt IS NULL
          AND (notice_retry_after IS NULL OR notice_retry_after<=t)
          AND (notice_first_attempt IS NULL OR notice_first_attempt>t-interval '20 hours')))
  ) THEN RETURN; END IF;
  token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  INSERT INTO arrival_auto_preview.recovery_tokens VALUES (sha256(convert_to(token,'UTF8')),t+interval '1 minute');
  PERFORM net.http_post(
    url:='https://preview.goeast.ai/api/internal/arrival-preview-recovery',
    body:='{}'::jsonb,
    headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||token),
    timeout_milliseconds:=45000);
END;
$$;
REVOKE ALL ON FUNCTION arrival_auto_preview.kick_recovery() FROM PUBLIC, anon, authenticated, service_role, goeast_arrival_preview_worker;
SELECT cron.schedule('goeast-arrival-qa-recovery','* * * * *',
  'select arrival_auto_preview.kick_recovery()');
COMMIT;
