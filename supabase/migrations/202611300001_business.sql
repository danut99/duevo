begin;
create table if not exists public.business_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 name text not null check (char_length(btrim(name)) between 1 and 100),
 activity text not null check (activity in ('broker','service','itp')),
 created_at timestamptz not null default now()
);
create table if not exists public.business_records (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.business_profiles(user_id) on delete cascade,
 client_name text not null check (char_length(btrim(client_name)) between 1 and 100),
 phone text not null default '' check (char_length(phone) <= 30),
 plate text not null check (char_length(btrim(plate)) between 1 and 30),
 kind text not null check (kind in ('RCA','ITP','REV')),
 due_date date not null,
 created_at timestamptz not null default now()
);
create index if not exists business_records_owner_due on public.business_records(user_id,due_date);
alter table public.business_profiles enable row level security;
alter table public.business_records enable row level security;
revoke all on public.business_profiles, public.business_records from anon, authenticated;
grant select,insert,update,delete on public.business_profiles, public.business_records to authenticated;
grant all on public.business_profiles, public.business_records to service_role;
drop policy if exists own_business_profile on public.business_profiles;
create policy own_business_profile on public.business_profiles for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
drop policy if exists own_business_records on public.business_records;
create policy own_business_records on public.business_records for all to authenticated using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));
commit;
