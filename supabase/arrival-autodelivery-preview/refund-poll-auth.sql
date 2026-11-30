-- Existing GoEast Preview only, with worker.sql already installed.
BEGIN;
ALTER TABLE arrival_auto_preview.jobs ADD COLUMN refund_checked_at timestamptz;
GRANT SELECT (refund_checked_at), UPDATE (refund_checked_at) ON arrival_auto_preview.jobs TO goeast_arrival_preview_worker;
COMMIT;
