begin;
alter table public.vehicle_service_history add column if not exists cost_amount numeric(12,2);
alter table public.vehicle_service_history add column if not exists cost_currency text;
alter table public.vehicle_service_history drop constraint if exists vehicle_service_cost_valid;
alter table public.vehicle_service_history add constraint vehicle_service_cost_valid check (
 (cost_amount is null and cost_currency is null) or
 (cost_amount is not null and cost_amount >= 0 and cost_currency is not null and cost_currency in ('RON','EUR','USD'))
);
commit;
