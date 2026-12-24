create unique index if not exists payment_transactions_one_active_rental_booking_uidx
on public.payment_transactions(rental_booking_id)
where rental_booking_id is not null
  and status in ('created','pending','authorized','paid','partially_refunded');

create unique index if not exists payment_transactions_one_active_hotel_booking_uidx
on public.payment_transactions(hotel_booking_id)
where hotel_booking_id is not null
  and status in ('created','pending','authorized','paid','partially_refunded');
