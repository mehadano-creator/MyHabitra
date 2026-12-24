-- LocaHome payment ledger foundation.
-- No payment provider is activated and no commission rule is seeded by this migration.
-- All financial records are server-managed; never store PAN/CVC/cardholder secrets here.

create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  booking_type text not null check (booking_type in ('rental','hotel')),
  rental_booking_id uuid references public.rental_bookings(id) on delete restrict,
  hotel_booking_id uuid references public.hotel_bookings(id) on delete restrict,
  payer_id uuid not null references auth.users(id) on delete restrict,
  payee_id uuid not null references auth.users(id) on delete restrict,
  provider text not null check (provider in ('aslan','stripe','mangopay','chari','manual')),
  provider_session_id text,
  provider_payment_id text,
  idempotency_key text not null unique,
  status text not null default 'created'
    check (status in ('created','pending','authorized','paid','failed','cancelled','partially_refunded','refunded')),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  amount_minor bigint not null check (amount_minor > 0),
  commission_bps integer not null default 0 check (commission_bps between 0 and 10000),
  platform_fee_minor bigint not null default 0 check (platform_fee_minor >= 0),
  host_net_minor bigint not null check (host_net_minor >= 0),
  provider_fee_minor bigint check (provider_fee_minor is null or provider_fee_minor >= 0),
  checkout_url text,
  provider_reference text,
  metadata jsonb not null default '{}'::jsonb,
  expires_at timestamptz,
  paid_at timestamptz,
  failed_at timestamptz,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_transactions_exactly_one_booking
    check ((rental_booking_id is not null)::integer + (hotel_booking_id is not null)::integer = 1),
  constraint payment_transactions_booking_type_matches
    check ((booking_type = 'rental' and rental_booking_id is not null and hotel_booking_id is null)
        or (booking_type = 'hotel' and hotel_booking_id is not null and rental_booking_id is null)),
  constraint payment_transactions_amount_split
    check (platform_fee_minor + host_net_minor = amount_minor)
);

create unique index if not exists payment_transactions_provider_session_uidx
  on public.payment_transactions(provider, provider_session_id)
  where provider_session_id is not null;
create unique index if not exists payment_transactions_provider_payment_uidx
  on public.payment_transactions(provider, provider_payment_id)
  where provider_payment_id is not null;
create index if not exists payment_transactions_payer_created_idx
  on public.payment_transactions(payer_id, created_at desc);
create index if not exists payment_transactions_payee_created_idx
  on public.payment_transactions(payee_id, created_at desc);
create index if not exists payment_transactions_status_created_idx
  on public.payment_transactions(status, created_at);

create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('aslan','stripe','mangopay','chari')),
  provider_event_id text not null,
  event_type text not null,
  payload jsonb not null,
  processing_status text not null default 'received'
    check (processing_status in ('received','processing','processed','ignored','failed')),
  processing_error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique(provider, provider_event_id)
);
create index if not exists payment_webhook_events_status_idx
  on public.payment_webhook_events(processing_status, received_at);

create table if not exists public.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  payment_transaction_id uuid not null references public.payment_transactions(id) on delete restrict,
  provider_refund_id text,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'requested'
    check (status in ('requested','pending','succeeded','failed','cancelled')),
  reason text,
  requested_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists payment_refunds_provider_uidx
  on public.payment_refunds(payment_transaction_id, provider_refund_id)
  where provider_refund_id is not null;
create index if not exists payment_refunds_transaction_idx
  on public.payment_refunds(payment_transaction_id, created_at desc);

create table if not exists public.host_payment_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  provider text not null check (provider in ('aslan','stripe','mangopay','chari')),
  country_code char(2) not null,
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  external_account_id text,
  onboarding_status text not null default 'not_started'
    check (onboarding_status in ('not_started','pending','under_review','verified','restricted','rejected')),
  payouts_enabled boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, provider, country_code, currency)
);
create index if not exists host_payment_accounts_user_idx
  on public.host_payment_accounts(user_id, provider);

create table if not exists public.platform_commission_rules (
  id uuid primary key default gen_random_uuid(),
  country_code char(2),
  booking_type text check (booking_type in ('rental','hotel')),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  commission_bps integer not null check (commission_bps between 0 and 10000),
  fixed_fee_minor bigint not null default 0 check (fixed_fee_minor >= 0),
  is_active boolean not null default false,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists platform_commission_rules_active_idx
  on public.platform_commission_rules(is_active, country_code, booking_type, currency);

create table if not exists public.host_payouts (
  id uuid primary key default gen_random_uuid(),
  payment_transaction_id uuid not null references public.payment_transactions(id) on delete restrict,
  host_id uuid not null references auth.users(id) on delete restrict,
  provider text not null check (provider in ('aslan','stripe','mangopay','chari','manual')),
  provider_payout_id text,
  amount_minor bigint not null check (amount_minor > 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  status text not null default 'pending'
    check (status in ('pending','processing','paid','failed','cancelled','held')),
  scheduled_at timestamptz,
  paid_at timestamptz,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(provider, provider_payout_id)
);
create index if not exists host_payouts_host_created_idx
  on public.host_payouts(host_id, created_at desc);
create index if not exists host_payouts_status_idx
  on public.host_payouts(status, scheduled_at);

alter table public.payment_transactions enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.payment_refunds enable row level security;
alter table public.host_payment_accounts enable row level security;
alter table public.platform_commission_rules enable row level security;
alter table public.host_payouts enable row level security;

revoke all on public.payment_transactions from anon, authenticated;
revoke all on public.payment_webhook_events from anon, authenticated;
revoke all on public.payment_refunds from anon, authenticated;
revoke all on public.host_payment_accounts from anon, authenticated;
revoke all on public.platform_commission_rules from anon, authenticated;
revoke all on public.host_payouts from anon, authenticated;

comment on table public.payment_transactions is 'Server-managed payment ledger. Never store card numbers or CVC data here.';
comment on table public.payment_webhook_events is 'Server-only idempotent provider webhook inbox; signatures must be verified before insertion.';
comment on table public.payment_refunds is 'Server-managed full and partial refund ledger.';
comment on table public.host_payment_accounts is 'Server-managed seller onboarding and payout account state; no client writes.';
comment on table public.platform_commission_rules is 'Admin-managed commission rules. No active rule is created by default.';
comment on table public.host_payouts is 'Server-managed seller payout ledger.';
