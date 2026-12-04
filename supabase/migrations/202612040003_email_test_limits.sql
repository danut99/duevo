begin;

alter table public.email_preferences add column if not exists previous_test_at timestamptz;

create or replace function public.email_test_status(account_id uuid, reserve boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 prefs public.email_preferences%rowtype;
 checked_at timestamptz;
 retry_at timestamptz;
begin
 -- Serialize reservations for the same account before calling SMTP.
 select * into prefs from public.email_preferences where user_id=account_id for update;
 if not found or not prefs.enabled then
  return jsonb_build_object('allowed',false,'retryAt',null);
 end if;

 checked_at := clock_timestamp();
 retry_at := greatest(prefs.last_test_at+interval '15 minutes',prefs.previous_test_at+interval '24 hours');
 if retry_at > checked_at then
  return jsonb_build_object('allowed',false,'retryAt',retry_at);
 end if;

 if reserve then
  update public.email_preferences set previous_test_at=prefs.last_test_at,last_test_at=checked_at where user_id=account_id;
  retry_at := greatest(checked_at+interval '15 minutes',prefs.last_test_at+interval '24 hours');
 else
  retry_at := null;
 end if;
 return jsonb_build_object('allowed',true,'retryAt',retry_at);
end $$;

revoke all on function public.email_test_status(uuid,boolean) from public,anon,authenticated;
grant execute on function public.email_test_status(uuid,boolean) to service_role;

commit;
