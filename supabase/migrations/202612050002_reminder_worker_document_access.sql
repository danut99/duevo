-- The email and push workers read the current schedule after claiming a delivery.
grant select (id, user_id, profile_id, name, entry_type, expires, event_time,
 reminder_version, completed_at, subscription_id) on public.documents to service_role;

notify pgrst, 'reload schema';
