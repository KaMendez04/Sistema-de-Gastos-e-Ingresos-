-- =============================================================
-- Suscripciones (Netflix, Spotify, gimnasio, iCloud…)
-- Cada suscripción tiene su propio rubro en el plan (budget_items):
-- la app llena sola los montos proyectados según la frecuencia,
-- y los pagos se registran como movimientos de ese rubro.
-- =============================================================

create table public.subscriptions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  item_id      uuid references public.budget_items on delete set null,
  name         text not null,
  amount       numeric(14,2) not null check (amount >= 0),
  currency     text not null default 'CRC',
  frequency    text not null default 'monthly' check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date   date not null,                 -- próximo cobro (o día en que termina la prueba gratis)
  is_trial     boolean not null default false, -- prueba gratis: el primer cobro es start_date
  remind_days  int not null default 1 check (remind_days between -1 and 30), -- -1 = sin aviso
  active       boolean not null default true,
  notes        text,
  created_at   timestamptz not null default now()
);
create index on public.subscriptions (user_id);

alter table public.subscriptions enable row level security;

create policy "suscripciones propias" on public.subscriptions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.subscriptions to authenticated;
