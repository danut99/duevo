create table public.subscriptions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 profile_id uuid not null,
 name text not null check (length(trim(name)) between 1 and 120),
 amount numeric(12,2) not null check (amount >= 0),
 currency text not null check (currency in ('RON','EUR','USD')),
 interval_months integer not null check (interval_months between 1 and 120),
 next_date date not null,
 created_at timestamptz not null default now(),
 foreign key (profile_id, user_id) references public.wallet_profiles(id, user_id) on delete cascade
);
alter table public.subscriptions enable row level security;
create policy subscriptions_owner on public.subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
