create index if not exists host_payouts_payment_transaction_id_idx
  on public.host_payouts (payment_transaction_id);

create index if not exists hotel_seasonal_rates_hotel_id_idx
  on public.hotel_seasonal_rates (hotel_id);

create index if not exists payment_refunds_requested_by_idx
  on public.payment_refunds (requested_by);

create index if not exists platform_commission_rules_created_by_idx
  on public.platform_commission_rules (created_by);
