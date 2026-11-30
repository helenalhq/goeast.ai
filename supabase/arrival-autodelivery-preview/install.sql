-- Explicit QA install only. No grants, API exposure, or production migration.
create schema arrival_auto_preview;
revoke all on schema arrival_auto_preview from public;
create table arrival_auto_preview.jobs (
  order_id uuid primary key,
  owner_id text not null,
  event_id text not null unique,
  paid_at timestamptz not null,
  deadline timestamptz not null,
  state text not null default 'generating' check (state in ('generating','completed','timed_out')),
  lease_token uuid,
  lease_until timestamptz,
  completed_at timestamptz,
  pdf bytea,
  pdf_sha text,
  png bytea,
  png_sha text,
  notice_state text check (notice_state = 'pending'),
  check ((state = 'completed') = (completed_at is not null and pdf is not null and png is not null and pdf_sha is not null and png_sha is not null and notice_state is not null))
);
alter table arrival_auto_preview.jobs enable row level security;
create index arrival_auto_preview_jobs_queue on arrival_auto_preview.jobs (paid_at, order_id) where state = 'generating';
