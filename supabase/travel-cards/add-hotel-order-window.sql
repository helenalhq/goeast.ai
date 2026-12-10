-- Additive, private; apply in the isolated Preview first.
begin;
alter table travel_cards.hotel_requests
 add column if not exists pay_by timestamptz,
 add column if not exists ready_by timestamptz;
alter table travel_cards.hotel_payments
 add column if not exists late_payment_at timestamptz;
alter table travel_cards.hotel_requests add constraint hotel_quote_window
 check ((pay_by is null and ready_by is null) or
        (pay_by is not null and ready_by is not null and pay_by < ready_by));
alter table travel_cards.hotel_payments add constraint hotel_late_payment_verified
 check (late_payment_at is null or (paid_at is not null and late_payment_at=paid_at));
do $$
begin
 if exists(select from pg_roles where rolname='goeast_hotel_runtime') then
   grant insert(pay_by,ready_by) on travel_cards.hotel_requests to goeast_hotel_runtime;
   grant update(late_payment_at) on travel_cards.hotel_payments to goeast_hotel_runtime;
 end if;
 if exists(select from pg_roles where rolname='goeast_arrival_orders_runtime') then
   if has_column_privilege('goeast_arrival_orders_runtime','travel_cards.hotel_requests','brief','INSERT') and
      has_column_privilege('goeast_arrival_orders_runtime','travel_cards.hotel_payments','paid_at','UPDATE') then
     grant insert(pay_by,ready_by) on travel_cards.hotel_requests to goeast_arrival_orders_runtime;
     grant update(late_payment_at) on travel_cards.hotel_payments to goeast_arrival_orders_runtime;
   end if;
 end if;
end $$;
commit;
