-- For the dedicated Preview database only, after install.sql.
-- The web role has no INSERT/UPDATE/DELETE permission in this schema.
grant usage on schema arrival_auto_preview to goeast_arrival_orders_runtime;
grant select (order_id,owner_id,state,deadline,pdf,pdf_sha,png,png_sha)
on arrival_auto_preview.jobs to goeast_arrival_orders_runtime;
create policy preview_owner_read on arrival_auto_preview.jobs for select
to goeast_arrival_orders_runtime
using (owner_id = nullif(pg_catalog.current_setting('arrival_auto_preview.owner',true),''));
