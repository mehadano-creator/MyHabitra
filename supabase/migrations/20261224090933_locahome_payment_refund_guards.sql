create or replace function public.enforce_payment_refund_limit()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_amount_minor bigint;
  v_currency text;
  v_payment_status text;
  v_existing_refunds bigint;
begin
  if tg_op = 'UPDATE' and (
    new.payment_transaction_id <> old.payment_transaction_id
    or new.currency <> old.currency
  ) then
    raise exception 'Refund transaction and currency are immutable';
  end if;
  select amount_minor, currency, status
    into v_amount_minor, v_currency, v_payment_status
  from public.payment_transactions
  where id = new.payment_transaction_id
  for update;
  if not found then raise exception 'Payment transaction not found'; end if;
  if new.currency <> v_currency then raise exception 'Refund currency must match payment currency'; end if;
  if v_payment_status not in ('paid','partially_refunded') then raise exception 'Only captured payments can be refunded'; end if;
  select coalesce(sum(amount_minor), 0) into v_existing_refunds
  from public.payment_refunds
  where payment_transaction_id = new.payment_transaction_id
    and status in ('requested','pending','succeeded')
    and (tg_op <> 'UPDATE' or id <> old.id);
  if v_existing_refunds + new.amount_minor > v_amount_minor then
    raise exception 'Refund total cannot exceed the captured payment amount';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.enforce_payment_refund_limit() from public, anon, authenticated;
drop trigger if exists payment_refunds_enforce_limit on public.payment_refunds;
create trigger payment_refunds_enforce_limit
before insert or update on public.payment_refunds
for each row execute function public.enforce_payment_refund_limit();

create or replace function public.set_payment_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.set_payment_updated_at() from public, anon, authenticated;
drop trigger if exists payment_transactions_set_updated_at on public.payment_transactions;
create trigger payment_transactions_set_updated_at before update on public.payment_transactions
for each row execute function public.set_payment_updated_at();
drop trigger if exists payment_refunds_set_updated_at on public.payment_refunds;
create trigger payment_refunds_set_updated_at before update on public.payment_refunds
for each row execute function public.set_payment_updated_at();
drop trigger if exists host_payment_accounts_set_updated_at on public.host_payment_accounts;
create trigger host_payment_accounts_set_updated_at before update on public.host_payment_accounts
for each row execute function public.set_payment_updated_at();
drop trigger if exists host_payouts_set_updated_at on public.host_payouts;
create trigger host_payouts_set_updated_at before update on public.host_payouts
for each row execute function public.set_payment_updated_at();
