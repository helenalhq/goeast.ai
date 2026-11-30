-- Apply only in the existing GoEast Preview project after payment-bridge.sql.
-- Provision a separately scoped, login-enabled connection credential out of band;
-- it must not be postgres, service_role, or the website order role.
BEGIN;
CREATE ROLE goeast_arrival_preview_worker NOLOGIN NOINHERIT;
GRANT USAGE ON SCHEMA arrival_auto_preview TO goeast_arrival_preview_worker;
GRANT SELECT (order_id,event_id,paid_at,deadline,state,lease_token,lease_until,completed_at,qa_trip,
  notice_first_attempt,notice_retry_after,notice_token,notice_receipt)
ON arrival_auto_preview.jobs TO goeast_arrival_preview_worker;
GRANT UPDATE (state,lease_token,lease_until,completed_at,pdf,pdf_sha,png,png_sha,notice_state,
  notice_first_attempt,notice_retry_after,notice_token,notice_receipt,notice_accepted_at)
ON arrival_auto_preview.jobs TO goeast_arrival_preview_worker;
CREATE POLICY preview_test_worker ON arrival_auto_preview.jobs TO goeast_arrival_preview_worker
USING (qa_trip IS NOT NULL AND left(event_id,5)='tran_')
WITH CHECK (qa_trip IS NOT NULL AND left(event_id,5)='tran_');
COMMIT;
