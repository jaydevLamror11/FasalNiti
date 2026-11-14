-- FasalNiti core schema
-- Buyers, their offers, immutable deal snapshots, and an isolated PII vault.
-- Security model:
--   * The browser uses the public anon key and can only READ verified buyers' active offers.
--   * All writes happen in Edge Functions using the service role (which bypasses RLS).
--   * Farmer phone numbers live only in user_pii_vault, AES-256-GCM encrypted, with no
--     policies at all — no client role can read it. Buyers get a phone number only through
--     the buyer-deal Edge Function, and only after the deal is MUTUAL_ACCEPTED.

-- ---------------------------------------------------------------------------
-- buyer_profiles
-- ---------------------------------------------------------------------------
create table public.buyer_profiles (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid unique references auth.users (id) on delete set null, -- buyer's login, if any
  display_name     text not null check (char_length(display_name) between 2 and 120),
  buyer_type       text not null check (buyer_type in ('endBuyer', 'processor', 'mandi', 'fpo', 'trader')),
  location         text not null default '' check (char_length(location) <= 120),
  is_kyc_verified  boolean not null default false,
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- buyer_offers  (all money in ₹; costs are for the whole lot, matching calculateNetReturn)
-- ---------------------------------------------------------------------------
create table public.buyer_offers (
  id                        uuid primary key default gen_random_uuid(),
  buyer_id                  uuid not null references public.buyer_profiles (id) on delete cascade,
  crop                      text not null check (crop in ('wheat', 'paddy', 'mustard', 'bajra', 'maize', 'cotton', 'chana')),
  distance_km               numeric(8, 2) not null default 0 check (distance_km >= 0),
  quoted_price_per_quintal  numeric(12, 2) not null check (quoted_price_per_quintal > 0),
  freight_cost              numeric(12, 2) not null default 0 check (freight_cost >= 0),
  grading_cost              numeric(12, 2) not null default 0 check (grading_cost >= 0),
  handling_cost             numeric(12, 2) not null default 0 check (handling_cost >= 0),
  storage_cost              numeric(12, 2) not null default 0 check (storage_cost >= 0),
  market_fee                numeric(12, 2) not null default 0 check (market_fee >= 0),
  other_deductions          numeric(12, 2) not null default 0 check (other_deductions >= 0),
  spoilage_risk_allowance   numeric(12, 2) not null default 0 check (spoilage_risk_allowance >= 0),
  min_quantity_quintals     numeric(10, 2) not null default 0 check (min_quantity_quintals >= 0),
  max_quantity_quintals     numeric(10, 2) check (max_quantity_quintals is null or max_quantity_quintals >= min_quantity_quintals),
  valid_until               timestamptz,
  is_active                 boolean not null default true,
  created_at                timestamptz not null default now()
);

create index buyer_offers_active_crop_idx on public.buyer_offers (crop) where is_active;

-- ---------------------------------------------------------------------------
-- user_pii_vault  (service role only)
-- ---------------------------------------------------------------------------
create table public.user_pii_vault (
  id                uuid primary key default gen_random_uuid(),
  phone_hmac        text not null unique,          -- HMAC-SHA256(phone, PHONE_HMAC_SECRET), hex; used for lookup
  phone_ciphertext  text not null,                 -- AES-256-GCM ciphertext+tag, base64
  phone_iv          text not null,                 -- 96-bit GCM nonce, base64 (unique per encryption)
  key_version       smallint not null default 1,   -- which PII_ENCRYPTION_KEY was used (for rotation)
  created_at        timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- deal_requests  (immutable financial snapshot; only status may change, once)
-- ---------------------------------------------------------------------------
create table public.deal_requests (
  id                       uuid primary key default gen_random_uuid(),
  offer_id                 uuid not null references public.buyer_offers (id) on delete restrict,
  buyer_id                 uuid not null references public.buyer_profiles (id) on delete restrict,
  farmer_phone_hmac        text not null,
  pii_vault_id             uuid not null references public.user_pii_vault (id) on delete restrict,
  crop                     text not null,
  quantity_quintals        numeric(10, 2) not null check (quantity_quintals > 0),
  snapshot_quoted_price    numeric(12, 2) not null,
  snapshot_gross_revenue   numeric(14, 2) not null,
  snapshot_total_costs     numeric(14, 2) not null,
  snapshot_net_in_hand     numeric(14, 2) not null,
  snapshot_itemized_costs  jsonb not null,
  status                   text not null default 'PENDING'
                           check (status in ('PENDING', 'MUTUAL_ACCEPTED', 'DECLINED', 'CANCELLED')),
  created_at               timestamptz not null default now(),
  responded_at             timestamptz
);

create index deal_requests_buyer_idx on public.deal_requests (buyer_id, created_at desc);
-- One open request per farmer per offer (stops duplicate taps creating duplicate deals).
create unique index deal_requests_one_pending_idx
  on public.deal_requests (offer_id, farmer_phone_hmac) where status = 'PENDING';

create function public.deal_requests_guard() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'deal_requests rows are immutable and cannot be deleted';
  end if;

  if (new.id, new.offer_id, new.buyer_id, new.farmer_phone_hmac, new.pii_vault_id, new.crop,
      new.quantity_quintals, new.snapshot_quoted_price, new.snapshot_gross_revenue,
      new.snapshot_total_costs, new.snapshot_net_in_hand, new.snapshot_itemized_costs, new.created_at)
     is distinct from
     (old.id, old.offer_id, old.buyer_id, old.farmer_phone_hmac, old.pii_vault_id, old.crop,
      old.quantity_quintals, old.snapshot_quoted_price, old.snapshot_gross_revenue,
      old.snapshot_total_costs, old.snapshot_net_in_hand, old.snapshot_itemized_costs, old.created_at) then
    raise exception 'deal_requests snapshot fields are immutable';
  end if;

  if new.status is distinct from old.status then
    if old.status <> 'PENDING' then
      raise exception 'deal status % is final', old.status;
    end if;
    new.responded_at := now();
  elsif new.responded_at is distinct from old.responded_at then
    raise exception 'responded_at is set automatically';
  end if;

  return new;
end;
$$;

create trigger deal_requests_immutable
  before update or delete on public.deal_requests
  for each row execute function public.deal_requests_guard();

-- ---------------------------------------------------------------------------
-- Helper: the buyer profile owned by the signed-in user (avoids exposing user_id)
-- ---------------------------------------------------------------------------
create function public.current_buyer_id() returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.buyer_profiles where user_id = auth.uid()
$$;

revoke all on function public.current_buyer_id() from public;
grant execute on function public.current_buyer_id() to authenticated;

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------
alter table public.buyer_profiles enable row level security;
alter table public.buyer_offers   enable row level security;
alter table public.deal_requests  enable row level security;
alter table public.user_pii_vault enable row level security;

-- Defence in depth: clients get no write privileges at all, and only the columns they need.
revoke all on public.buyer_profiles, public.buyer_offers, public.deal_requests, public.user_pii_vault
  from anon, authenticated;

grant select (id, display_name, buyer_type, location, is_kyc_verified)
  on public.buyer_profiles to anon, authenticated;

grant select (id, buyer_id, crop, distance_km, quoted_price_per_quintal, freight_cost, grading_cost,
              handling_cost, storage_cost, market_fee, other_deductions, spoilage_risk_allowance,
              min_quantity_quintals, max_quantity_quintals, valid_until, is_active)
  on public.buyer_offers to anon, authenticated;

-- Buyers may read their own deals, but never the farmer's phone hash or vault id.
grant select (id, offer_id, buyer_id, crop, quantity_quintals, snapshot_quoted_price,
              snapshot_gross_revenue, snapshot_total_costs, snapshot_net_in_hand,
              snapshot_itemized_costs, status, created_at, responded_at)
  on public.deal_requests to authenticated;

create policy "Public can read verified buyers"
  on public.buyer_profiles for select to anon, authenticated
  using (is_kyc_verified);

create policy "Public can read active offers of verified buyers"
  on public.buyer_offers for select to anon, authenticated
  using (
    is_active
    and (valid_until is null or valid_until > now())
    and exists (
      select 1 from public.buyer_profiles bp
      where bp.id = buyer_offers.buyer_id and bp.is_kyc_verified
    )
  );

create policy "Buyers can read their own deals"
  on public.deal_requests for select to authenticated
  using (buyer_id = public.current_buyer_id());

-- user_pii_vault: RLS enabled with NO policies => unreadable and unwritable by anon/authenticated.
