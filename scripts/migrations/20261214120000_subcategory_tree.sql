-- Árbol de subcategorías: categoría > subcategoría > sub-subcategoría (3 niveles).
-- Se corre una vez en el SQL Editor de Supabase. Es idempotente.
--
-- Los productos siguen guardando el NOMBRE de la subcategoría en
-- ram_products.subcategory. Por eso los nombres de las sub-subcategorías son
-- únicos dentro de cada categoría (índice parcial de abajo): un nombre
-- identifica un solo nodo hoja y no hay ambigüedad.

alter table public.ram_subcategories
  add column if not exists parent_id uuid
  references public.ram_subcategories (id) on delete cascade;

create index if not exists ram_subcategories_parent_idx
  on public.ram_subcategories (parent_id);

-- Reemplaza la unicidad (category_id, name) por una por nivel:
-- una subcategoría "Cables" y su hija "Cables" pueden convivir.
alter table public.ram_subcategories
  drop constraint if exists ram_subcategories_unique;

create unique index if not exists ram_subcategories_root_unique
  on public.ram_subcategories (category_id, lower(name))
  where parent_id is null;

create unique index if not exists ram_subcategories_child_unique
  on public.ram_subcategories (category_id, lower(name))
  where parent_id is not null;

-- El padre tiene que ser de la misma categoría y ser de primer nivel
-- (máximo 3 niveles contando la categoría).
create or replace function public.ram_subcategories_check_parent()
returns trigger
language plpgsql
as $$
declare
  parent record;
begin
  if new.parent_id is null then
    return new;
  end if;
  if new.parent_id = new.id then
    raise exception 'Una subcategoría no puede ser su propio padre';
  end if;
  select category_id, parent_id into parent
    from public.ram_subcategories where id = new.parent_id;
  if not found then
    raise exception 'La subcategoría padre no existe';
  end if;
  if parent.category_id <> new.category_id then
    raise exception 'La subcategoría padre debe ser de la misma categoría';
  end if;
  if parent.parent_id is not null then
    raise exception 'Solo se admiten 3 niveles: categoría, subcategoría y sub-subcategoría';
  end if;
  if exists (select 1 from public.ram_subcategories where parent_id = new.id) then
    raise exception 'Esta subcategoría tiene hijas: no puede pasar a ser hija de otra';
  end if;
  return new;
end;
$$;

drop trigger if exists ram_subcategories_check_parent on public.ram_subcategories;
create trigger ram_subcategories_check_parent
  before insert or update of parent_id, category_id on public.ram_subcategories
  for each row execute function public.ram_subcategories_check_parent();
