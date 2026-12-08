-- GoEast Preview project prmwojrejszfdmoqebxb only.
begin;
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
create policy hotel_payments_runtime on travel_cards.hotel_payments to goeast_arrival_orders_runtime using (true) with check (true);
create policy hotel_payment_blocks_runtime on travel_cards.hotel_payment_blocks to goeast_arrival_orders_runtime using (true) with check (true);
grant select on travel_cards.hotel_payments,travel_cards.hotel_payment_blocks to goeast_arrival_orders_runtime;
grant insert(id), update(checkout_id,checkout_url,provider_order,transaction_id,paid_at,blocked_at,notice_id) on travel_cards.hotel_payments to goeast_arrival_orders_runtime;
grant insert(transaction_id) on travel_cards.hotel_payment_blocks to goeast_arrival_orders_runtime;
commit;
