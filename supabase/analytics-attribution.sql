-- Neto Store | Inteligência da Loja - atribuição de compras e análise de carrinhos
-- Execute no SQL Editor do projeto Supabase conectado à Neto Store.
-- Não altera produtos, estoque, vendas antigas ou pagamentos.

alter table public.web_orders
  add column if not exists analytics_visitor_id text,
  add column if not exists analytics_session_id text;

create index if not exists web_orders_analytics_session_idx
  on public.web_orders (owner_id, analytics_session_id, status, paid_at desc);

create index if not exists store_analytics_events_session_idx
  on public.store_analytics_events (session_id, event_name, created_at desc);
