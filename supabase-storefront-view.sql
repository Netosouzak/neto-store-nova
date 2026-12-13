-- Promo price migration and public catalog view
alter table public.products add column if not exists promo_price numeric(10,2) null;
alter table public.products add column if not exists category text null;

-- Neto Store Nova: public, read-only catalog projection
-- Run in Supabase SQL Editor. Only public display fields and products currently in stock are exposed.
-- The stock column is deliberately normalized to 1 so the public view does not reveal exact inventory quantities.
create or replace view public.storefront_products
with (security_invoker = false)
as
select
  id,
  name,
  price,
  promo_price,
  image_url,
  additional_images,
  category,
  1::integer as stock
from public.products
where user_id = '62aaeb91-84a0-4933-bb5b-b20302888e07'
  and stock > 0;

grant select on public.storefront_products to anon, authenticated;
