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
  v_current_refund_id uuid;
begin
  if tg_op = 'UPDATE' then
    v_current_refund_id := old.id;
    if new.payment_transaction_id <> old.payment_transaction_id
      or new.currency <> old.currency then
      raise exception 'Refund transaction and currency are immutable';
    end if;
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
    and (v_current_refund_id is null or id <> v_current_refund_id);
  if v_existing_refunds + new.amount_minor > v_amount_minor then
    raise exception 'Refund total cannot exceed the captured payment amount';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
