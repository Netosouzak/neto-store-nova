-- Neto Store Nova: public, read-only catalog projection
-- Run in Supabase SQL Editor. This view exposes only display fields and only the owner's products.
create or replace view public.storefront_products
with (security_invoker = false)
as
select
  id,
  name,
  price,
  image_url,
  additional_images,
  stock
from public.products
where user_id = '62aaeb91-84a0-4933-bb5b-b20302888e07'
  and stock > 0;

grant select on public.storefront_products to anon, authenticated;
