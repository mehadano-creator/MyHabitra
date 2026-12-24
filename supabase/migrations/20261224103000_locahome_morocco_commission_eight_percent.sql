insert into public.platform_commission_rules
  (country_code, booking_type, currency, commission_bps, fixed_fee_minor, is_active, starts_at)
values
  ('MA', 'rental', 'MAD', 800, 0, true, now()),
  ('MA', 'hotel',  'MAD', 800, 0, true, now());
