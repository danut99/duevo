alter table public.subscriptions
 add column if not exists trial_ends_on date,
 add column if not exists cancel_by date,
 add column if not exists billing_channel text not null default 'other',
 add column if not exists management_url text,
 add column if not exists reminder_days integer[] not null default '{}';

alter table public.subscriptions drop constraint if exists subscriptions_reminder_settings;
alter table public.subscriptions add constraint subscriptions_reminder_settings check (
 billing_channel in ('direct', 'apple', 'google', 'other')
 and (management_url is null or (length(management_url) <= 500 and management_url ~ '^https://[^[:space:]]+$'))
 and (trial_ends_on is null or trial_ends_on <= next_date)
 and (cancel_by is null or (trial_ends_on is not null and cancel_by <= trial_ends_on))
 and cardinality(reminder_days) <= 4 and reminder_days <@ array[1,3,7,30]
 and array_position(reminder_days, null) is null
);
grant select on public.subscriptions to service_role;

-- A private schedule entry lets renewals use the existing push and email queues.
alter table public.documents add column if not exists subscription_id uuid
 references public.subscriptions(id) on delete cascade;
create unique index if not exists documents_subscription_id on public.documents(subscription_id);
drop policy if exists private_subscription_schedule on public.documents;
create policy private_subscription_schedule on public.documents as restrictive
 for all to authenticated using (subscription_id is null) with check (subscription_id is null);

create or replace function public.sync_subscription_reminders() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
 due_on date := coalesce(new.cancel_by, new.trial_ends_on, new.next_date);
 leads integer[] := array(select distinct lead from unnest(new.reminder_days) lead order by lead desc);
begin
 -- Deleting the schedule also removes any deliveries queued for the old date.
 delete from public.documents
 where subscription_id = new.id
 and (new.cancelled_at is not null or cardinality(leads) = 0 or expires <> due_on
      or user_id <> new.user_id or profile_id <> new.profile_id);
 if new.cancelled_at is not null or cardinality(leads) = 0 then return new; end if;

 insert into public.documents as schedule
  (subscription_id, user_id, profile_id, name, category, entry_type, expires, days, reminder_days)
 values (new.id, new.user_id, new.profile_id, new.name, 'Personal', 'other', due_on, leads[1], leads)
 on conflict (subscription_id) do update
 set name = excluded.name, days = excluded.days, reminder_days = excluded.reminder_days
 where (schedule.name, schedule.reminder_days) is distinct from (excluded.name, excluded.reminder_days);
 return new;
end;
$$;
revoke all on function public.sync_subscription_reminders() from public, anon, authenticated;
drop trigger if exists sync_subscription_reminders on public.subscriptions;
create trigger sync_subscription_reminders after insert or update on public.subscriptions
 for each row execute function public.sync_subscription_reminders();
