create table if not exists public.user_notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  in_app_messages boolean not null default true,
  in_app_bookings boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_notification_preferences enable row level security;
grant select, insert, update on public.user_notification_preferences to authenticated;

drop policy if exists "Users read own notification preferences" on public.user_notification_preferences;
create policy "Users read own notification preferences"
  on public.user_notification_preferences for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own notification preferences" on public.user_notification_preferences;
create policy "Users insert own notification preferences"
  on public.user_notification_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own notification preferences" on public.user_notification_preferences;
create policy "Users update own notification preferences"
  on public.user_notification_preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.notify_recipient_of_new_message()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_recipient_id uuid;
begin
  select
    case
      when conversation.participant_one_id = new.sender_id
        then conversation.participant_two_id
      else conversation.participant_one_id
    end
  into v_recipient_id
  from public.conversations as conversation
  where conversation.id = new.conversation_id
    and new.sender_id in (conversation.participant_one_id, conversation.participant_two_id)
    and conversation.participant_one_id <> conversation.participant_two_id;

  if v_recipient_id is not null
    and not exists (
      select 1
      from public.user_notification_preferences as preferences
      where preferences.user_id = v_recipient_id
        and preferences.in_app_messages = false
    )
  then
    insert into public.notifications (
      recipient_id, actor_id, conversation_id, message_id
    )
    values (v_recipient_id, new.sender_id, new.conversation_id, new.id)
    on conflict (message_id) do nothing;
  end if;

  return new;
end;
$function$;

create or replace function public.notify_rental_booking_event()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_property_owner_id uuid;
  v_event_type text;
  v_recipient_user_id uuid;
  v_actor_user_id uuid;
begin
  select property_row.owner_id
  into v_property_owner_id
  from public.properties as property_row
  where property_row.id = new.property_id;

  if tg_op = 'INSERT' then
    if new.status = 'pending' then
      v_event_type := 'booking_request';
      v_recipient_user_id := v_property_owner_id;
      v_actor_user_id := new.tenant_id;
    end if;
  elsif new.status is distinct from old.status then
    case new.status
      when 'accepted' then
        v_event_type := 'booking_accepted';
        v_recipient_user_id := new.tenant_id;
        v_actor_user_id := v_property_owner_id;
      when 'rejected' then
        v_event_type := 'booking_rejected';
        v_recipient_user_id := new.tenant_id;
        v_actor_user_id := v_property_owner_id;
      when 'cancelled' then
        v_event_type := 'booking_cancelled';
        if old.status = 'pending' and auth.uid() = new.tenant_id then
          v_recipient_user_id := v_property_owner_id;
          v_actor_user_id := new.tenant_id;
        else
          v_recipient_user_id := new.tenant_id;
          v_actor_user_id := v_property_owner_id;
        end if;
      when 'completed' then
        v_event_type := 'booking_completed';
        v_recipient_user_id := new.tenant_id;
        v_actor_user_id := v_property_owner_id;
      else
        return new;
    end case;
  else
    return new;
  end if;

  if v_event_type is not null
    and v_recipient_user_id is not null
    and v_actor_user_id is not null
    and v_recipient_user_id <> v_actor_user_id
    and not exists (
      select 1
      from public.user_notification_preferences as preferences
      where preferences.user_id = v_recipient_user_id
        and preferences.in_app_bookings = false
    )
  then
    insert into public.notifications (
      recipient_id, actor_id, conversation_id, message_id, booking_id, notification_type
    )
    values (
      v_recipient_user_id, v_actor_user_id, new.conversation_id, null, new.id, v_event_type
    )
    on conflict (booking_id, notification_type)
      where booking_id is not null
    do nothing;
  end if;

  return new;
end;
$function$;
