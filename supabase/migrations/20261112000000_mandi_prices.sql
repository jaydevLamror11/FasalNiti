-- Cache of official AGMARKNET daily mandi prices (via data.gov.in), written and read only by
-- the mandi-prices Edge Function (service role). Keeping past days lets the app show the most
-- recent known price WITH its report date when today's data isn't available yet.

create table public.mandi_prices (
  -- Every AGMARKNET commodity is stored. `crop` is set only for FasalNiti's core crops.
  crop          text check (crop in ('wheat', 'paddy', 'mustard', 'bajra', 'maize', 'cotton', 'chana')),
  commodity     text not null,          -- exact AGMARKNET commodity name
  variety       text not null,
  grade         text not null,
  state         text not null,
  district      text not null,
  market        text not null,
  arrival_date  date not null,          -- report date (AGMARKNET sends DD/MM/YYYY; stored as a real date)
  min_price     numeric(12, 2) not null check (min_price > 0),
  max_price     numeric(12, 2) not null check (max_price > 0),
  modal_price   numeric(12, 2) not null check (modal_price > 0),
  fetched_at    timestamptz not null default now(),
  constraint mandi_prices_order check (min_price <= modal_price and modal_price <= max_price),
  primary key (state, district, market, commodity, variety, grade, arrival_date)
);

create index mandi_prices_commodity_date_idx on public.mandi_prices (commodity, arrival_date desc);

-- One row per data source: when we last tried / succeeded, and what went wrong.
create table public.mandi_sync_state (
  source              text primary key,
  last_attempt_at     timestamptz,
  last_success_at     timestamptz,
  source_updated_at   timestamptz,     -- data.gov.in's own "updated_date"
  last_error          text,
  records_seen        integer,
  stats               jsonb
);

alter table public.mandi_prices     enable row level security;
alter table public.mandi_sync_state enable row level security;

-- No policies and no client privileges: only the Edge Function (service role) can touch these.
revoke all on public.mandi_prices, public.mandi_sync_state from anon, authenticated;

-- Commodity catalogue (every commodity with its number of reports since a date), for the crop
-- picker and search. Executable by the service role only.
create function public.mandi_commodity_catalog(since date)
returns table (commodity text, reports bigint)
language sql
stable
set search_path = ''
as $$
  select commodity, count(*) as reports
  from public.mandi_prices
  where arrival_date >= since
  group by commodity
$$;

revoke all on function public.mandi_commodity_catalog(date) from public, anon, authenticated;
grant execute on function public.mandi_commodity_catalog(date) to service_role;
