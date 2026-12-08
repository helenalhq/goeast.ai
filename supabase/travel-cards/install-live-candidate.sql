-- GoEast live project vdmpcrgpvjeuozbalbpt only; run after separate approval.
-- Prerequisite: non-superuser dedicated go-east role goeast_hotel_runtime.
begin;
create schema travel_cards;
revoke all on schema travel_cards from public, anon, authenticated;
create table travel_cards.hotel_requests (
 id uuid primary key,
 owner_id uuid not null,
 state text not null default 'queued' check(state in ('queued','claimed','ready')),
 brief jsonb not null check(jsonb_typeof(brief)='object'),
 report jsonb check(report is null or jsonb_typeof(report)='object'),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check((state='ready')=(report is not null))
);
create index hotel_requests_owner_recent on travel_cards.hotel_requests(owner_id,created_at desc);
create index hotel_requests_queue on travel_cards.hotel_requests(created_at) where state in ('queued','claimed');
alter table travel_cards.hotel_requests enable row level security;
create policy hotel_requests_runtime on travel_cards.hotel_requests to goeast_hotel_runtime using(true) with check(true);
grant usage on schema travel_cards to goeast_hotel_runtime;
grant select on travel_cards.hotel_requests to goeast_hotel_runtime;
grant insert(id,owner_id,brief), update(state,report,updated_at) on travel_cards.hotel_requests to goeast_hotel_runtime;
create table travel_cards.hotel_payments(
 id uuid primary key references travel_cards.hotel_requests(id),
 checkout_id text unique, checkout_url text,
 provider_order text unique, transaction_id text unique, paid_at timestamptz,
 blocked_at timestamptz, notice_id text,
 created_at timestamptz not null default now(),
 check ((checkout_id is null)=(checkout_url is null)),
 check ((paid_at is null)=(transaction_id is null) and (paid_at is null)=(provider_order is null)),
 check (paid_at is null or checkout_id is not null),
 check (notice_id is null or paid_at is not null)
);
create table travel_cards.hotel_payment_blocks(transaction_id text primary key);
alter table travel_cards.hotel_payments enable row level security;
alter table travel_cards.hotel_payment_blocks enable row level security;
create policy hotel_payments_runtime on travel_cards.hotel_payments to goeast_hotel_runtime using (true) with check (true);
create policy hotel_payment_blocks_runtime on travel_cards.hotel_payment_blocks to goeast_hotel_runtime using (true) with check (true);
grant select on travel_cards.hotel_payments,travel_cards.hotel_payment_blocks to goeast_hotel_runtime;
grant insert(id), update(checkout_id,checkout_url,provider_order,transaction_id,paid_at,blocked_at,notice_id) on travel_cards.hotel_payments to goeast_hotel_runtime;
grant insert(transaction_id) on travel_cards.hotel_payment_blocks to goeast_hotel_runtime;
commit;
