-- Private payout bank details entered by each host.
-- Access is limited to the authenticated account owner via RLS.
create table if not exists public.host_bank_details (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  account_holder text not null,
  bank_name text not null,
  rib text not null,
  swift_bic text,
  country_code char(2) not null default 'MA',
  currency text not null default 'MAD' check (currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.host_bank_details enable row level security;
revoke all on public.host_bank_details from anon;
grant select, insert, update, delete on public.host_bank_details to authenticated;

drop policy if exists "Hosts can read their own bank details" on public.host_bank_details;
create policy "Hosts can read their own bank details"
  on public.host_bank_details for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Hosts can insert their own bank details" on public.host_bank_details;
create policy "Hosts can insert their own bank details"
  on public.host_bank_details for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Hosts can update their own bank details" on public.host_bank_details;
create policy "Hosts can update their own bank details"
  on public.host_bank_details for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Hosts can delete their own bank details" on public.host_bank_details;
create policy "Hosts can delete their own bank details"
  on public.host_bank_details for delete to authenticated
  using (auth.uid() = user_id);

comment on table public.host_bank_details is
  'Private host payout bank details. RLS restricts access to the owning authenticated user.';
