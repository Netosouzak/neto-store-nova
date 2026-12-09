-- Neto Store Gestão: venda com vários itens e módulo de cupons
-- Execute no Supabase SQL Editor uma única vez, antes de testar o novo caixa.

create table if not exists public.discount_coupons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  code text not null,
  discount_type text not null check (discount_type in ('percent','fixed')),
  value numeric(12,2) not null check (value > 0),
  min_purchase numeric(12,2) not null default 0 check (min_purchase >= 0),
  starts_at date,
  ends_at date,
  max_uses integer check (max_uses is null or max_uses > 0),
  used_count integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint discount_coupons_owner_code_unique unique(owner_id,code),
  constraint discount_coupons_percent_limit check (discount_type <> 'percent' or value <= 100),
  constraint discount_coupons_dates check (ends_at is null or starts_at is null or ends_at >= starts_at)
);
alter table public.sales add column if not exists discount_amount numeric(12,2) not null default 0;
alter table public.sales add column if not exists coupon_id uuid;
alter table public.sales add column if not exists coupon_code text;
alter table public.discount_coupons enable row level security;
drop policy if exists "store members manage own coupons" on public.discount_coupons;
create policy "store members manage own coupons" on public.discount_coupons
for all to authenticated using (owner_id = coalesce((select owner_id from public.store_members where user_id=auth.uid()),auth.uid()))
with check (owner_id = coalesce((select owner_id from public.store_members where user_id=auth.uid()),auth.uid()));

create or replace function public.register_sale_multi(
  p_items jsonb,
  p_payment_method text,
  p_customer_id uuid default null,
  p_manual_discount numeric default 0,
  p_manual_discount_mode text default 'fixed',
  p_coupon_code text default null
) returns jsonb
language plpgsql security definer set search_path=public
as $$
declare
  v_owner uuid;
  v_sale_id uuid;
  v_subtotal numeric(12,2):=0;
  v_manual numeric(12,2):=0;
  v_coupon_discount numeric(12,2):=0;
  v_total numeric(12,2):=0;
  v_coupon public.discount_coupons%rowtype;
  v_item jsonb;
  v_product public.products%rowtype;
  v_qty integer;
  v_price numeric(12,2);
  v_code text:=upper(trim(coalesce(p_coupon_code,'')));
begin
  if auth.uid() is null then raise exception 'Faça login para registrar a venda.'; end if;
  v_owner:=coalesce((select owner_id from public.store_members where user_id=auth.uid()),auth.uid());
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items)=0 then raise exception 'Adicione produtos à venda.'; end if;
  if p_manual_discount < 0 then raise exception 'Desconto manual inválido.'; end if;
  if p_manual_discount_mode not in ('fixed','percent') then raise exception 'Tipo de desconto inválido.'; end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty:=coalesce((v_item->>'quantity')::integer,0);
    if v_qty<1 then raise exception 'Quantidade inválida.'; end if;
    select * into v_product from public.products where id=(v_item->>'product_id')::uuid and user_id=v_owner for update;
    if not found then raise exception 'Produto não encontrado.'; end if;
    if v_product.stock < v_qty then raise exception 'Estoque insuficiente para %.',v_product.name; end if;
    v_price:=coalesce(v_product.promo_price,v_product.price);
    v_subtotal:=v_subtotal+(v_price*v_qty);
  end loop;

  v_manual:=case when p_manual_discount_mode='percent' then v_subtotal*least(p_manual_discount,100)/100 else least(p_manual_discount,v_subtotal) end;
  if v_code<>'' then
    select * into v_coupon from public.discount_coupons where owner_id=v_owner and code=v_code and active=true for update;
    if not found then raise exception 'Cupom não existe ou está desativado.'; end if;
    if v_coupon.starts_at is not null and current_date<v_coupon.starts_at then raise exception 'Cupom ainda não está válido.'; end if;
    if v_coupon.ends_at is not null and current_date>v_coupon.ends_at then raise exception 'Cupom expirado.'; end if;
    if v_coupon.max_uses is not null and v_coupon.used_count>=v_coupon.max_uses then raise exception 'Cupom atingiu o limite de usos.'; end if;
    if (v_subtotal-v_manual)<v_coupon.min_purchase then raise exception 'Venda não atingiu o valor mínimo do cupom.'; end if;
    v_coupon_discount:=case when v_coupon.discount_type='percent' then (v_subtotal-v_manual)*v_coupon.value/100 else least(v_coupon.value,v_subtotal-v_manual) end;
  end if;
  v_total:=greatest(0,v_subtotal-v_manual-v_coupon_discount);
  insert into public.sales(user_id,customer_id,total,payment_method,discount_amount,coupon_id,coupon_code)
  values(auth.uid(),p_customer_id,v_total,p_payment_method,v_manual+v_coupon_discount,case when v_code='' then null else v_coupon.id end,case when v_code='' then null else v_coupon.code end)
  returning id into v_sale_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_qty:=(v_item->>'quantity')::integer;
    select * into v_product from public.products where id=(v_item->>'product_id')::uuid and user_id=v_owner for update;
    v_price:=coalesce(v_product.promo_price,v_product.price);
    insert into public.sale_items(sale_id,product_id,quantity,unit_price) values(v_sale_id,v_product.id,v_qty,v_price);
    update public.products set stock=stock-v_qty where id=v_product.id;
  end loop;
  if v_code<>'' then update public.discount_coupons set used_count=used_count+1 where id=v_coupon.id; end if;
  return jsonb_build_object('id',v_sale_id,'subtotal',v_subtotal,'discount_amount',v_manual+v_coupon_discount,'total',v_total,'coupon_code',nullif(v_code,''));
end;
$$;
grant execute on function public.register_sale_multi(jsonb,text,uuid,numeric,text,text) to authenticated;
