alter table public.subscriptions drop constraint if exists subscriptions_currency_check;
alter table public.subscriptions add constraint subscriptions_currency_check check (
 currency in (
  'RON','EUR','USD','GBP','CHF','CAD','AUD','NZD','PLN','CZK',
  'HUF','DKK','NOK','SEK','JPY','INR','BRL','MXN','SGD','ZAR'
 )
);
