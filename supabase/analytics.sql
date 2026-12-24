-- Neto Store: eventos de navegação para o painel Inteligência da Loja
-- Não armazena nome, telefone, e-mail, IP ou conteúdo de formulários.
create table if not exists public.store_analytics_events (
  id bigint generated always as identity primary key,
  event_name text not null check (event_name in ('page_view','product_view','search','add_to_cart','checkout_started','category_filter')),
  visitor_id text not null,
  session_id text not null,
  page_path text,
  referrer text,
  search_term text,
  product_id text,
  product_name text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists store_analytics_events_created_at_idx
  on public.store_analytics_events (created_at desc);
create index if not exists store_analytics_events_event_created_idx
  on public.store_analytics_events (event_name, created_at desc);

alter table public.store_analytics_events enable row level security;

drop policy if exists "Public can record storefront analytics" on public.store_analytics_events;
create policy "Public can record storefront analytics"
  on public.store_analytics_events for insert
  to anon, authenticated
  with check (
    event_name in ('page_view','product_view','search','add_to_cart','checkout_started','category_filter')
    and length(visitor_id) between 1 and 100
    and length(session_id) between 1 and 100
    and (search_term is null or length(search_term) <= 100)
    and (product_name is null or length(product_name) <= 200)
  );

drop policy if exists "Store admins can read analytics" on public.store_analytics_events;
create policy "Store admins can read analytics"
  on public.store_analytics_events for select
  to authenticated
  using (
    exists (
      select 1 from public.store_members sm
      where sm.user_id = auth.uid()
        and sm.role in ('owner','admin')
    )
  );

grant insert on public.store_analytics_events to anon, authenticated;
grant select on public.store_analytics_events to authenticated;
