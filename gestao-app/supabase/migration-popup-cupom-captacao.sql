-- Neto Store: popup de cupom de boas-vindas, captação e configuração do desconto
-- Execute este arquivo no Supabase SQL Editor antes de ativar o popup.

create table if not exists public.promo_popup_settings (
  id integer primary key default 1 check (id = 1),
  active boolean not null default true,
  discount_percent numeric(5,2) not null default 10 check (discount_percent > 0 and discount_percent <= 100),
  coupon_code text not null default 'BEMVINDO',
  title text not null default 'DESCONTO EXCLUSIVO!',
  updated_at timestamptz not null default now()
);
insert into public.promo_popup_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.promo_popup_leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  email text not null,
  phone text not null,
  coupon_code text not null,
  discount_percent numeric(5,2) not null,
  marketing_consent boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists promo_popup_leads_email_unique on public.promo_popup_leads (lower(email));
alter table public.promo_popup_settings enable row level security;
alter table public.promo_popup_leads enable row level security;

drop policy if exists "public can read active promo settings" on public.promo_popup_settings;
create policy "public can read active promo settings" on public.promo_popup_settings
for select to anon, authenticated using (true);

drop policy if exists "store admins manage promo settings" on public.promo_popup_settings;
create policy "store admins manage promo settings" on public.promo_popup_settings
for all to authenticated
using (exists (select 1 from public.store_members sm where sm.user_id=auth.uid() and sm.role in ('owner','admin')))
with check (exists (select 1 from public.store_members sm where sm.user_id=auth.uid() and sm.role in ('owner','admin')));

drop policy if exists "visitors can register promo leads" on public.promo_popup_leads;
create policy "visitors can register promo leads" on public.promo_popup_leads
for insert to anon, authenticated with check (
  length(trim(full_name)) between 3 and 120 and
  length(trim(email)) between 5 and 254 and
  length(trim(phone)) between 8 and 30 and
  marketing_consent = true
);

drop policy if exists "store admins read promo leads" on public.promo_popup_leads;
create policy "store admins read promo leads" on public.promo_popup_leads
for select to authenticated
using (exists (select 1 from public.store_members sm where sm.user_id=auth.uid() and sm.role in ('owner','admin')));
