-- Apply ONLY to GoEast Preview Supabase project prmwojrejszfdmoqebxb.
-- Existing scoped GoEast runtime role is required. Do not apply in production.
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
create policy hotel_requests_runtime on travel_cards.hotel_requests to goeast_arrival_orders_runtime using(true) with check(true);
grant usage on schema travel_cards to goeast_arrival_orders_runtime;
grant select on travel_cards.hotel_requests to goeast_arrival_orders_runtime;
grant insert(id,owner_id,brief), update(state,report,updated_at) on travel_cards.hotel_requests to goeast_arrival_orders_runtime;
