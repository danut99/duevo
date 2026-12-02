-- Duevo Business workspace: clients, vehicles, richer due dates, history and a daily email digest.
-- Additive and repeatable. Legacy rows (client_name/phone/plate on business_records) are moved
-- into clients and vehicles, then those columns are dropped.
begin;

alter table public.business_profiles
 add column if not exists phone text not null default '' check (char_length(phone)<=30),
 add column if not exists email text not null default '' check (char_length(email)<=254),
 add column if not exists city text not null default '' check (char_length(city)<=80),
 add column if not exists message_template text not null default '' check (char_length(message_template)<=1000),
 add column if not exists digest_enabled boolean not null default false,
 add column if not exists digest_hour integer not null default 8 check (digest_hour between 0 and 23),
 add column if not exists digest_timezone text not null default 'Europe/Bucharest',
 add column if not exists lead_days integer[] not null default '{30,14,7,1}' check (cardinality(lead_days) between 1 and 8 and 0<=all(lead_days) and 365>=all(lead_days)),
 add column if not exists updated_at timestamptz not null default now();

create or replace function public.business_touch() returns trigger language plpgsql set search_path='' as $$
begin new.updated_at=now();return new;end $$;

create or replace function public.business_validate_profile() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from pg_catalog.pg_timezone_names where name=new.digest_timezone) then raise exception 'Invalid timezone';end if;
 new.lead_days=array(select distinct d from unnest(new.lead_days) d order by d desc);
 new.updated_at=now();
 return new;
end $$;
drop trigger if exists business_profiles_validate on public.business_profiles;
create trigger business_profiles_validate before insert or update on public.business_profiles for each row execute function public.business_validate_profile();

create table if not exists public.business_clients (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.business_profiles(user_id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 1 and 100),
 phone text not null default '' check (char_length(phone)<=30),
 email text not null default '' check (char_length(email)<=254),
 notes text not null default '' check (char_length(notes)<=2000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique (id,user_id)
);
create index if not exists business_clients_owner_name on public.business_clients(user_id,lower(name));
drop trigger if exists business_clients_touch on public.business_clients;
create trigger business_clients_touch before update on public.business_clients for each row execute function public.business_touch();

create table if not exists public.business_vehicles (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 client_id uuid not null,
 plate text not null check (char_length(btrim(plate)) between 1 and 30),
 model text not null default '' check (char_length(model)<=80),
 vin text not null default '' check (vin='' or vin ~ '^[A-HJ-NPR-Z0-9]{17}$'),
 created_at timestamptz not null default now(),
 unique (id,user_id),
 unique (id,client_id,user_id),
 foreign key (client_id,user_id) references public.business_clients(id,user_id) on delete cascade on update cascade
);
create unique index if not exists business_vehicles_owner_plate on public.business_vehicles(user_id,upper(regexp_replace(btrim(plate),'\s+',' ','g')));

alter table public.business_records
 add column if not exists client_id uuid,
 add column if not exists vehicle_id uuid,
 add column if not exists label text not null default '' check (char_length(label)<=80),
 add column if not exists notes text not null default '' check (char_length(notes)<=2000),
 add column if not exists amount numeric(12,2) check (amount is null or amount>=0),
 add column if not exists currency text not null default 'RON' check (currency in ('RON','EUR')),
 add column if not exists status text not null default 'open' check (status in ('open','contacted','confirmed','lost')),
 add column if not exists status_at timestamptz,
 add column if not exists updated_at timestamptz not null default now();
alter table public.business_records drop constraint if exists business_records_kind_check;
alter table public.business_records add constraint business_records_kind_check check (kind in ('RCA','ITP','CAS','ROV','REV','OTHER'));

-- Move legacy free-text client and plate fields into clients and vehicles.
do $$
begin
 if exists(select 1 from information_schema.columns where table_schema='public' and table_name='business_records' and column_name='client_name') then
  execute $q$
   insert into public.business_clients(user_id,name,phone)
   select distinct on (r.user_id,lower(btrim(r.client_name)),btrim(r.phone)) r.user_id,btrim(r.client_name),btrim(r.phone)
   from public.business_records r where r.client_id is null
   order by r.user_id,lower(btrim(r.client_name)),btrim(r.phone),r.created_at
  $q$;
  execute $q$
   update public.business_records r set client_id=c.id from public.business_clients c
   where r.client_id is null and c.user_id=r.user_id and lower(c.name)=lower(btrim(r.client_name)) and c.phone=btrim(r.phone)
  $q$;
  execute $q$
   insert into public.business_vehicles(user_id,client_id,plate)
   select distinct on (r.user_id,upper(regexp_replace(btrim(r.plate),'\s+',' ','g'))) r.user_id,r.client_id,upper(regexp_replace(btrim(r.plate),'\s+',' ','g'))
   from public.business_records r
   order by r.user_id,upper(regexp_replace(btrim(r.plate),'\s+',' ','g')),r.created_at
   on conflict do nothing
  $q$;
  -- A plate already attached to another client stays with its first client; the record keeps its own client.
  execute $q$
   update public.business_records r set vehicle_id=v.id from public.business_vehicles v
   where r.vehicle_id is null and v.user_id=r.user_id and v.client_id=r.client_id
   and upper(regexp_replace(btrim(v.plate),'\s+',' ','g'))=upper(regexp_replace(btrim(r.plate),'\s+',' ','g'))
  $q$;
  alter table public.business_records drop column client_name, drop column phone, drop column plate;
 end if;
end $$;

alter table public.business_records alter column client_id set not null;
do $$
begin
 if not exists(select 1 from pg_constraint where conname='business_records_id_owner') then
  alter table public.business_records add constraint business_records_id_owner unique (id,user_id);
 end if;
 if not exists(select 1 from pg_constraint where conname='business_records_client_owner') then
  alter table public.business_records add constraint business_records_client_owner foreign key (client_id,user_id) references public.business_clients(id,user_id) on delete cascade on update cascade;
 end if;
 -- The vehicle must belong to the record's client; moving a vehicle moves its open records with it.
 if not exists(select 1 from pg_constraint where conname='business_records_vehicle_owner') then
  alter table public.business_records add constraint business_records_vehicle_owner foreign key (vehicle_id,client_id,user_id) references public.business_vehicles(id,client_id,user_id) on delete set null (vehicle_id) on update cascade;
 end if;
end $$;
create index if not exists business_records_client on public.business_records(client_id);
drop trigger if exists business_records_touch on public.business_records;
create trigger business_records_touch before update on public.business_records for each row execute function public.business_touch();

create table if not exists public.business_record_events (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null,
 record_id uuid not null,
 action text not null check (action in ('created','contacted','confirmed','lost','reopened','renewed')),
 channel text check (channel is null or channel in ('phone','whatsapp','sms','email','visit')),
 note text not null default '' check (char_length(note)<=500),
 previous_due date,
 next_due date,
 amount numeric(12,2),
 created_at timestamptz not null default now(),
 foreign key (record_id,user_id) references public.business_records(id,user_id) on delete cascade
);
create index if not exists business_record_events_record on public.business_record_events(record_id,created_at desc);
create index if not exists business_record_events_owner on public.business_record_events(user_id,created_at desc);

create or replace function public.business_record_created() returns trigger language plpgsql set search_path='' as $$
begin
 insert into public.business_record_events(user_id,record_id,action,next_due,amount) values(new.user_id,new.id,'created',new.due_date,new.amount);
 return new;
end $$;
drop trigger if exists business_record_created on public.business_records;
create trigger business_record_created after insert on public.business_records for each row execute function public.business_record_created();

alter table public.business_clients enable row level security;
alter table public.business_vehicles enable row level security;
alter table public.business_record_events enable row level security;
revoke all on public.business_clients,public.business_vehicles,public.business_record_events from anon,authenticated;
grant select,insert,update,delete on public.business_clients,public.business_vehicles to authenticated;
grant select,insert,delete on public.business_record_events to authenticated;
grant all on public.business_clients,public.business_vehicles,public.business_record_events to service_role;
drop policy if exists own_business_clients on public.business_clients;
create policy own_business_clients on public.business_clients for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists own_business_vehicles on public.business_vehicles;
create policy own_business_vehicles on public.business_vehicles for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists own_business_events on public.business_record_events;
create policy own_business_events on public.business_record_events for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

-- Status change and its history entry in one statement, under the caller's RLS.
create or replace function public.business_record_action(target uuid,next_status text,contact_channel text default null,event_note text default '')
returns public.business_records language plpgsql security invoker set search_path='' as $$
declare result public.business_records;
begin
 if next_status not in ('open','contacted','confirmed','lost') then raise exception 'Invalid status';end if;
 update public.business_records set status=next_status,status_at=case when next_status='open' then null else now() end
 where id=target and user_id=auth.uid() returning * into result;
 if result.id is null then raise exception 'Record not found';end if;
 insert into public.business_record_events(user_id,record_id,action,channel,note,next_due)
 values(result.user_id,result.id,case next_status when 'open' then 'reopened' else next_status end,contact_channel,coalesce(left(event_note,500),''),result.due_date);
 return result;
end $$;

-- Renewal moves the due date forward only if nobody changed it meanwhile.
create or replace function public.business_renew_record(target uuid,expected_due date,new_due date,new_amount numeric default null,event_note text default '')
returns public.business_records language plpgsql security invoker set search_path='' as $$
declare result public.business_records;
begin
 if new_due is null or new_due<=expected_due then raise exception 'New due date must follow the current one';end if;
 update public.business_records set due_date=new_due,status='open',status_at=null,amount=coalesce(new_amount,amount)
 where id=target and user_id=auth.uid() and due_date=expected_due returning * into result;
 if result.id is null then raise exception 'Record changed or not found';end if;
 insert into public.business_record_events(user_id,record_id,action,note,previous_due,next_due,amount)
 values(result.user_id,result.id,'renewed',coalesce(left(event_note,500),''),expected_due,new_due,result.amount);
 return result;
end $$;
revoke all on function public.business_record_action(uuid,text,text,text) from public,anon;
revoke all on function public.business_renew_record(uuid,date,date,numeric,text) from public,anon;
grant execute on function public.business_record_action(uuid,text,text,text) to authenticated;
grant execute on function public.business_renew_record(uuid,date,date,numeric,text) to authenticated;

-- Daily digest queue for the business owner's confirmed account email.
create table if not exists public.business_digest_deliveries (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.business_profiles(user_id) on delete cascade,
 local_date date not null,
 status text not null default 'pending' check (status in ('pending','sending','accepted','failed','cancelled')),
 attempts integer not null default 0,
 next_attempt timestamptz not null default now(),
 lease_token uuid,
 lease_until timestamptz,
 error_code text,
 created_at timestamptz not null default now(),
 unique (user_id,local_date)
);
create index if not exists business_digest_pending on public.business_digest_deliveries(status,next_attempt);
alter table public.business_digest_deliveries enable row level security;
revoke all on public.business_digest_deliveries from anon,authenticated;
grant select on public.business_digest_deliveries to authenticated;
grant all on public.business_digest_deliveries to service_role;
drop policy if exists own_business_digests on public.business_digest_deliveries;
create policy own_business_digests on public.business_digest_deliveries for select to authenticated using (user_id=(select auth.uid()));

create or replace function public.claim_business_digests(batch_size integer default 5)
returns setof public.business_digest_deliveries language plpgsql security definer set search_path='' as $$
begin
 insert into public.business_digest_deliveries(user_id,local_date)
 select p.user_id,(now() at time zone p.digest_timezone)::date
 from public.business_profiles p join auth.users u on u.id=p.user_id and u.email_confirmed_at is not null and u.email is not null
 where p.digest_enabled and extract(hour from now() at time zone p.digest_timezone)>=p.digest_hour
 and exists(select 1 from public.business_records r where r.user_id=p.user_id and r.status<>'lost'
  and (r.due_date-(now() at time zone p.digest_timezone)::date)=any(p.lead_days))
 on conflict (user_id,local_date) do nothing;
 update public.business_digest_deliveries q set status='cancelled',lease_token=null,lease_until=null
 from public.business_profiles p where p.user_id=q.user_id and q.status='pending'
 and (not p.digest_enabled or q.local_date<>(now() at time zone p.digest_timezone)::date);
 update public.business_digest_deliveries set status='failed',error_code='retry_limit' where status='sending' and attempts>=5 and lease_until<now();
 return query with candidates as (
  select id from public.business_digest_deliveries where (status='pending' and next_attempt<=now() or status='sending' and lease_until<now())
  and attempts<5 order by created_at for update skip locked limit greatest(1,least(batch_size,5))
 ) update public.business_digest_deliveries q set status='sending',attempts=q.attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '10 minutes'
 from candidates c where q.id=c.id returning q.*;
end $$;
create or replace function public.finish_business_digest(delivery_id uuid,claim_token uuid,result_code integer)
returns void language sql security definer set search_path='' as $$
 update public.business_digest_deliveries set
 status=case when result_code between 200 and 299 then 'accepted' when result_code=409 then 'cancelled' when attempts>=5 or result_code between 400 and 499 then 'failed' else 'pending' end,
 next_attempt=now()+make_interval(mins=>15*attempts),error_code=case when result_code between 200 and 299 then null else result_code::text end,
 lease_token=null,lease_until=null
 where id=delivery_id and lease_token=claim_token and status='sending'
$$;
revoke all on function public.claim_business_digests(integer) from public,anon,authenticated;
revoke all on function public.finish_business_digest(uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.claim_business_digests(integer) to service_role;
grant execute on function public.finish_business_digest(uuid,uuid,integer) to service_role;
commit;
