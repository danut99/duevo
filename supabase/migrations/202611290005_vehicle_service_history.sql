begin;
create table if not exists public.vehicle_service_history (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 profile_id uuid not null,
 vehicle_id uuid not null,
 description text not null check (char_length(btrim(description)) between 1 and 120),
 service_date date not null,
 mileage_km integer check (mileage_km is null or mileage_km between 0 and 9999999),
 created_at timestamptz not null default now(),
 foreign key (vehicle_id,profile_id,user_id) references public.vehicles(id,profile_id,user_id) on delete cascade
);
create index if not exists vehicle_service_history_vehicle_date on public.vehicle_service_history(vehicle_id,service_date desc);
alter table public.vehicle_service_history enable row level security;
revoke all on public.vehicle_service_history from anon,authenticated;
grant select,insert,update,delete on public.vehicle_service_history to authenticated;
grant all on public.vehicle_service_history to service_role;
drop policy if exists own_vehicle_service_history on public.vehicle_service_history;
create policy own_vehicle_service_history on public.vehicle_service_history for all to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
commit;
