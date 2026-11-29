-- =============================================================
--  Mi Presupuesto · esquema inicial
--  Cada usuaria/o ve y edita SOLO sus propios datos (RLS).
--  No contiene datos personales: solo estructura y categorías
--  genéricas que se crean al registrarse.
-- =============================================================

-- ---------- Perfil y preferencias ----------
create table public.profiles (
  id                     uuid primary key references auth.users on delete cascade,
  display_name           text,
  base_currency          text    not null default 'CRC',   -- moneda en la que se ven los reportes
  secondary_currency     text    not null default 'USD',   -- moneda alterna (ej. salario en dólares)
  default_exchange_rate  numeric(14,4) not null default 1, -- 1 unidad secundaria = X base
  default_tax_rate       numeric(6,2)  not null default 0, -- % de impuesto cobrado en factura (ej. IVA)
  theme                  text    not null default 'light', -- light | dark | palette1 | palette2 | custom
  custom_theme           jsonb,
  created_at             timestamptz not null default now()
);

-- ---------- Categorías (los "sobres") ----------
-- kind:
--   income      -> dinero que entra
--   expense     -> salidas comprometidas (obligaciones, metas y compras)
--   allocation  -> sobres que se apartan del dinero libre (ahorro, emergencias, personales)
-- El "colchón libre" no es categoría: se calcula como lo que sobra.
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  name         text not null,
  kind         text not null check (kind in ('income','expense','allocation')),
  color        text not null default '#E8B4BC',
  icon         text not null default 'circle',
  description  text,
  strategy     text,
  is_planned_purchases boolean not null default false, -- sus rubros aparecen en "Compras planeadas"
  -- cómo leer la diferencia proyectado vs real:
  --   more_is_better -> ingresos, ahorro (llegar o pasarse es positivo)
  --   less_is_better -> gastos (gastar menos de lo proyectado es positivo)
  direction    text not null default 'less_is_better' check (direction in ('more_is_better','less_is_better')),
  sort_order   int  not null default 0,
  archived     boolean not null default false,
  created_at   timestamptz not null default now()
);
create index on public.categories (user_id);

-- ---------- Rubros / conceptos dentro de cada categoría ----------
-- calc_type:
--   fixed   -> el monto proyectado se escribe directo
--   hourly  -> se proyectan horas y el monto = horas * unit_rate
-- taxable         -> (ingresos) se le suma el impuesto del mes (ej. IVA 13 %)
-- is_tax_payment  -> (gastos) se le suma automáticamente el impuesto cobrado ese mes
create table public.budget_items (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users on delete cascade,
  category_id     uuid not null references public.categories on delete cascade,
  name            text not null,
  currency        text not null default 'CRC',
  calc_type       text not null default 'fixed' check (calc_type in ('fixed','hourly')),
  unit_rate       numeric(14,2),
  taxable         boolean not null default false,
  is_tax_payment  boolean not null default false,
  notes           text,
  sort_order      int  not null default 0,
  archived        boolean not null default false,
  created_at      timestamptz not null default now()
);
create index on public.budget_items (user_id);
create index on public.budget_items (category_id);

-- ---------- Configuración por mes ----------
create table public.budget_months (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  period         date not null check (extract(day from period) = 1), -- primer día del mes
  exchange_rate  numeric(14,4) not null default 1,
  tax_rate       numeric(6,2)  not null default 0,
  notes          text,
  unique (user_id, period)
);

-- ---------- Lo PROYECTADO por rubro y mes ----------
-- amount = monto (o horas si el rubro es 'hourly'), en la moneda del rubro
create table public.projections (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users on delete cascade,
  item_id   uuid not null references public.budget_items on delete cascade,
  period    date not null check (extract(day from period) = 1),
  amount    numeric(14,2) not null default 0,
  note      text,
  unique (item_id, period)
);
create index on public.projections (user_id, period);

-- ---------- Lo REAL: movimientos ----------
create table public.transactions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users on delete cascade,
  category_id  uuid not null references public.categories on delete cascade,
  item_id      uuid references public.budget_items on delete set null,
  occurred_on  date not null default current_date,
  amount       numeric(14,2) not null check (amount >= 0),
  currency     text not null default 'CRC',
  hours        numeric(10,2),
  description  text,
  created_at   timestamptz not null default now()
);
create index on public.transactions (user_id, occurred_on);
create index on public.transactions (item_id);

-- =============================================================
--  Seguridad: Row Level Security
-- =============================================================
alter table public.profiles      enable row level security;
alter table public.categories    enable row level security;
alter table public.budget_items  enable row level security;
alter table public.budget_months enable row level security;
alter table public.projections   enable row level security;
alter table public.transactions  enable row level security;

create policy "perfil propio" on public.profiles
  for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "categorias propias" on public.categories
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "rubros propios" on public.budget_items
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "meses propios" on public.budget_months
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "proyecciones propias" on public.projections
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "movimientos propios" on public.transactions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- =============================================================
--  Al registrarse: crear perfil + categorías genéricas
-- =============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));

  insert into public.categories (user_id, name, kind, color, icon, description, strategy, is_planned_purchases, sort_order, direction) values
    (new.id, 'Ingresos', 'income', '#C9B8E8', 'wallet',
      'Todo el dinero que entra: salario, honorarios, ventas.',
      'Registra cada pago apenas lo recibas.', false, 0, 'more_is_better'),
    (new.id, 'Obligaciones e impuestos', 'expense', '#E8B4BC', 'receipt',
      'Gastos fijos legales y del hogar que no se pueden postergar.',
      'Programa transferencias automáticas el día de pago.', false, 1, 'less_is_better'),
    (new.id, 'Metas y compras', 'expense', '#F2C6A8', 'shopping-bag',
      'Compras puntuales planificadas y pedidos con tope.',
      'Ponle un tope a cada compra y compáralo con lo que realmente pagaste.', true, 2, 'less_is_better'),
    (new.id, 'Ahorro principal', 'allocation', '#B5D8C3', 'piggy-bank',
      'Capital para construir patrimonio a mediano y largo plazo.',
      'Apártalo primero, como si fuera un gasto fijo.', false, 3, 'more_is_better'),
    (new.id, 'Fondo de emergencias', 'allocation', '#A8D5D8', 'shield',
      'Reserva para imprevistos de salud o eventos graves.',
      'Mantenlo líquido pero separado de tu tarjeta diaria.', false, 4, 'more_is_better'),
    (new.id, 'Gastos personales', 'allocation', '#D6C5E8', 'sparkles',
      'Salidas, gustos y recreación sin culpa, dentro del límite.',
      'Retira semanalmente para no gastar de más.', false, 5, 'less_is_better');

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
