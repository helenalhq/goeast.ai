-- Additive migration for the private GoEast hotel card schema only.
begin;
create table travel_cards.hotel_payment_exceptions (
 checkout_id text primary key check (checkout_id ~ '^ch_[A-Za-z0-9]{3,64}$'),
 provider_order text not null check (provider_order ~ '^ord_[A-Za-z0-9]{3,64}$'),
 reason text not null check (reason in ('unbound', 'not_found', 'pending')),
 opened_at timestamptz not null default now(),
 notice_id uuid
);
alter table travel_cards.hotel_payment_exceptions enable row level security;
revoke all on travel_cards.hotel_payment_exceptions from public, anon, authenticated;
create policy hotel_payment_exceptions_runtime on travel_cards.hotel_payment_exceptions to goeast_hotel_runtime using (true) with check (true);
grant select, insert(checkout_id, provider_order, reason), update(notice_id) on travel_cards.hotel_payment_exceptions to goeast_hotel_runtime;
commit;
