-- ⚠️  TEST DATA ONLY — for trying the real OTP + connect flow before real buyers are onboarded.
-- Run it once in Supabase Dashboard → SQL Editor. It is NOT a migration and is never run automatically.
-- Every buyer is named "TEST – …" so it is obvious in the app.
--
-- Remove before launch with:
--   update public.buyer_offers set is_active = false
--     where buyer_id in (select id from public.buyer_profiles where display_name like 'TEST – %');
--   update public.buyer_profiles set is_kyc_verified = false where display_name like 'TEST – %';
-- (Rows that already have deal_requests cannot be deleted — deals are immutable by design.)

with buyers as (
  insert into public.buyer_profiles (display_name, buyer_type, location, is_kyc_verified)
  values
    ('TEST – Panipat Roller Flour Mill', 'endBuyer',  'Panipat, Haryana', true),
    ('TEST – Sonipat APMC Mandi',        'mandi',     'Sonipat, Haryana', true),
    ('TEST – Kundli Flour Mill',         'processor', 'Kundli, Haryana',  true)
  returning id, display_name
)
insert into public.buyer_offers
  (buyer_id, crop, distance_km, quoted_price_per_quintal, freight_cost, grading_cost, handling_cost,
   storage_cost, market_fee, other_deductions, min_quantity_quintals, max_quantity_quintals, valid_until)
select b.id, o.crop, o.distance_km, o.price, o.freight, o.grading, o.handling, o.storage, o.fee, o.other,
       o.min_qty, o.max_qty, now() + interval '30 days'
from buyers b
join (values
  ('TEST – Panipat Roller Flour Mill', 'wheat', 30, 2400, 1200, 300, 200,   0,   0,   0, 10, 500),
  ('TEST – Sonipat APMC Mandi',        'wheat',  8, 2200,  600,   0, 200,   0, 200,   0,  1, null),
  ('TEST – Kundli Flour Mill',         'wheat', 42, 2450, 4200, 800, 600, 500,   0, 500, 20, 1000),
  ('TEST – Sonipat APMC Mandi',        'paddy',  8, 2300,  600,   0, 250,   0, 230,   0,  1, null)
) as o(name, crop, distance_km, price, freight, grading, handling, storage, fee, other, min_qty, max_qty)
  on o.name = b.display_name;
