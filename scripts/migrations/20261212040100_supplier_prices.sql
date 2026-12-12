-- Listas mayoristas y precios parseados (Precios Proveedores).
-- Aplicar en el SQL editor de Supabase. Es idempotente.

create table if not exists public.supplier_lists (
  id uuid primary key default gen_random_uuid(),
  supplier_name text not null,
  supplier_key text not null,
  list_date date not null,
  source_chat text,
  raw_text text,
  active boolean not null default true,
  item_count integer not null default 0 check (item_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.supplier_price_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.supplier_lists (id) on delete cascade,
  supplier_name text not null,
  supplier_key text not null,
  list_date date not null,
  model text not null,
  normalized_key text not null,
  condition text not null check (
    condition in (
      'sellado',
      'cpo',
      'open_box',
      'activado',
      'resellado',
      'usado',
      'tester',
      'replica'
    )
  ),
  category text not null default 'Otros',
  storage text,
  ram text,
  color text,
  sku text,
  cost_usd numeric(12, 2) not null check (cost_usd >= 0),
  ram_sale_price_usd numeric(12, 2) not null check (ram_sale_price_usd >= 0),
  raw_line text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.supplier_sync_log (
  id uuid primary key default gen_random_uuid(),
  list_id uuid references public.supplier_lists (id) on delete set null,
  dry_run boolean not null default false,
  match_conditions text not null default 'sellado',
  matched integer not null default 0 check (matched >= 0),
  updated integer not null default 0 check (updated >= 0),
  skipped integer not null default 0 check (skipped >= 0),
  details jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists supplier_lists_supplier_date_uidx
  on public.supplier_lists (supplier_key, list_date);

create index if not exists supplier_lists_supplier_active_idx
  on public.supplier_lists (supplier_key, active, list_date desc);

create index if not exists supplier_price_items_list_id_idx
  on public.supplier_price_items (list_id);

create index if not exists supplier_price_items_compare_idx
  on public.supplier_price_items (normalized_key, condition, cost_usd);

create index if not exists supplier_price_items_active_supplier_idx
  on public.supplier_price_items (supplier_key, active, list_date desc);

create index if not exists supplier_sync_log_created_idx
  on public.supplier_sync_log (created_at desc);

alter table public.supplier_lists enable row level security;
alter table public.supplier_price_items enable row level security;
alter table public.supplier_sync_log enable row level security;

drop policy if exists "supplier_lists_admin_all" on public.supplier_lists;
create policy "supplier_lists_admin_all" on public.supplier_lists
  for all to authenticated
  using ((select public.ram_is_admin()))
  with check ((select public.ram_is_admin()));

drop policy if exists "supplier_price_items_admin_all" on public.supplier_price_items;
create policy "supplier_price_items_admin_all" on public.supplier_price_items
  for all to authenticated
  using ((select public.ram_is_admin()))
  with check ((select public.ram_is_admin()));

drop policy if exists "supplier_sync_log_admin_select" on public.supplier_sync_log;
create policy "supplier_sync_log_admin_select" on public.supplier_sync_log
  for select to authenticated
  using ((select public.ram_is_admin()));

drop policy if exists "supplier_sync_log_admin_insert" on public.supplier_sync_log;
create policy "supplier_sync_log_admin_insert" on public.supplier_sync_log
  for insert to authenticated
  with check ((select public.ram_is_admin()));

revoke all on table public.supplier_lists from public, anon;
revoke all on table public.supplier_price_items from public, anon;
revoke all on table public.supplier_sync_log from public, anon;

grant select, insert, update, delete on table public.supplier_lists to authenticated, service_role;
grant select, insert, update, delete on table public.supplier_price_items to authenticated, service_role;
grant select, insert on table public.supplier_sync_log to authenticated, service_role;
