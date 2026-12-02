alter table public.subscriptions add column if not exists cancelled_at timestamptz;
