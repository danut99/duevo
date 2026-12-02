-- Authenticated users can access only their own rows through the existing RLS policy.
grant select, insert, update, delete on public.subscriptions to authenticated;
notify pgrst, 'reload schema';
