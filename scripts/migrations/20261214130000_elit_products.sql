-- Vínculo de productos con Elit, para re-sincronizar sin duplicar.
-- Se corre una vez en el SQL Editor de Supabase. Es idempotente.
alter table public.ram_products
  add column if not exists elit_id bigint;

-- UNIQUE común (no índice parcial): permite varios NULL y sirve para upsert.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'ram_products_elit_id_key'
  ) then
    alter table public.ram_products
      add constraint ram_products_elit_id_key unique (elit_id);
  end if;
end $$;
