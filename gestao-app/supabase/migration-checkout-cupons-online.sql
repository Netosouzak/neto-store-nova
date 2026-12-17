-- Neto Store: cupom no checkout online e contabilização após pagamento aprovado.
-- Execute no Supabase SQL Editor antes de publicar/testar o checkout com cupons.

alter table public.web_orders
  add column if not exists coupon_id uuid,
  add column if not exists coupon_code text,
  add column if not exists discount_amount numeric(12,2) not null default 0,
  add column if not exists coupon_redeemed_at timestamptz;

-- A contagem só aumenta quando o pedido está pago e apenas uma vez,
-- mesmo que o Mercado Pago envie notificações repetidas.
create or replace function public.redeem_web_order_coupon(p_order_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coupon_id uuid;
begin
  update public.web_orders
     set coupon_redeemed_at = now()
   where id = p_order_id
     and status = 'paid'
     and coupon_id is not null
     and coupon_redeemed_at is null
  returning coupon_id into v_coupon_id;

  if v_coupon_id is null then
    return false;
  end if;

  update public.discount_coupons
     set used_count = used_count + 1
   where id = v_coupon_id;

  return true;
end;
$$;

revoke all on function public.redeem_web_order_coupon(uuid) from public, anon, authenticated;
grant execute on function public.redeem_web_order_coupon(uuid) to service_role;
