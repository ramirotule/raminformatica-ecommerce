-- Sorteo Motorola Razr 60 (/referidos).
-- Aplicar en el SQL editor de Supabase. Es idempotente.
--
-- Chances = 1 si Instagram está validado + 1 si TikTok está validado
--         + 1 por cada referido validado, sin tope.
-- Instagram lo valida el webhook (service role). TikTok no tiene API:
-- queda pending hasta un update con rol postgres o service_role, por ejemplo:
--   update public.ram_giveaway_participants
--   set tiktok_status = 'validated'
--   where tiktok_handle = 'usuario';

create table if not exists public.ram_giveaway_participants (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  referral_code text not null,
  instagram_handle text,
  tiktok_handle text,
  instagram_status text not null default 'pending',
  tiktok_status text not null default 'pending',
  instagram_igsid text,
  whatsapp text,
  referred_by uuid references public.ram_giveaway_participants (user_id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ram_giveaway_participants_name_chk
    check (char_length(btrim(display_name)) between 2 and 80),
  constraint ram_giveaway_participants_code_chk
    check (referral_code ~ '^[a-z0-9]{8}$'),
  constraint ram_giveaway_participants_ig_handle_chk
    check (instagram_handle is null or instagram_handle ~ '^[a-z0-9._]{2,30}$'),
  constraint ram_giveaway_participants_tt_handle_chk
    check (tiktok_handle is null or tiktok_handle ~ '^[a-z0-9._]{2,30}$'),
  constraint ram_giveaway_participants_ig_status_chk
    check (instagram_status in ('pending', 'validated', 'rejected')),
  constraint ram_giveaway_participants_tt_status_chk
    check (tiktok_status in ('pending', 'validated', 'rejected')),
  constraint ram_giveaway_participants_whatsapp_chk
    check (whatsapp is null or whatsapp ~ '^[0-9]{8,15}$'),
  constraint ram_giveaway_participants_no_self_ref_chk
    check (referred_by is null or referred_by <> user_id)
);

create table if not exists public.ram_giveaway_referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references public.ram_giveaway_participants (user_id) on delete cascade,
  referred_user_id uuid not null references public.ram_giveaway_participants (user_id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  validated_at timestamptz,
  constraint ram_giveaway_referrals_status_chk
    check (status in ('pending', 'validated', 'rejected')),
  constraint ram_giveaway_referrals_no_self_chk
    check (referrer_id <> referred_user_id),
  constraint ram_giveaway_referrals_referred_uidx unique (referred_user_id)
);

create unique index if not exists ram_giveaway_participants_code_uidx
  on public.ram_giveaway_participants (referral_code);

create index if not exists ram_giveaway_participants_referred_by_idx
  on public.ram_giveaway_participants (referred_by);

create unique index if not exists ram_giveaway_participants_ig_handle_uidx
  on public.ram_giveaway_participants (instagram_handle)
  where instagram_handle is not null;

create unique index if not exists ram_giveaway_participants_tt_handle_uidx
  on public.ram_giveaway_participants (tiktok_handle)
  where tiktok_handle is not null;

create unique index if not exists ram_giveaway_participants_igsid_uidx
  on public.ram_giveaway_participants (instagram_igsid)
  where instagram_igsid is not null;

create index if not exists ram_giveaway_referrals_referrer_idx
  on public.ram_giveaway_referrals (referrer_id);

create index if not exists ram_giveaway_referrals_validated_referrer_idx
  on public.ram_giveaway_referrals (referrer_id)
  where status = 'validated';

create or replace function public.ram_giveaway_alias(full_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when cleaned = '' then 'Participante'
    when strpos(cleaned, ' ') = 0 then cleaned
    else split_part(cleaned, ' ', 1) || ' ' || left(split_part(cleaned, ' ', 2), 1) || '.'
  end
  from (
    select regexp_replace(btrim(coalesce(full_name, '')), '\s+', ' ', 'g') as cleaned
  ) s
$$;

create or replace function public.ram_giveaway_chance_count(
  ig_status text,
  tt_status text,
  validated_referrals integer
)
returns integer
language sql
immutable
set search_path = ''
as $$
  select
    (case when ig_status = 'validated' then 1 else 0 end)
    + (case when tt_status = 'validated' then 1 else 0 end)
    + greatest(coalesce(validated_referrals, 0), 0)
$$;

create or replace function public.ram_giveaway_protect_participant()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.updated_at := now();
    if current_user in ('anon', 'authenticated') then
      new.instagram_status := 'pending';
      new.tiktok_status := 'pending';
      new.referred_by := null;
      new.instagram_igsid := null;
    end if;
    return new;
  end if;

  new.updated_at := now();
  if current_user in ('anon', 'authenticated') then
    new.user_id := old.user_id;
    new.referral_code := old.referral_code;
    new.referred_by := old.referred_by;
    new.created_at := old.created_at;
    if new.instagram_handle is distinct from old.instagram_handle then
      new.instagram_status := 'pending';
      new.instagram_igsid := null;
    else
      new.instagram_status := old.instagram_status;
      new.instagram_igsid := old.instagram_igsid;
    end if;
    if new.tiktok_handle is distinct from old.tiktok_handle then
      new.tiktok_status := 'pending';
    else
      new.tiktok_status := old.tiktok_status;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists ram_giveaway_participants_protect on public.ram_giveaway_participants;
create trigger ram_giveaway_participants_protect
  before insert or update on public.ram_giveaway_participants
  for each row execute function public.ram_giveaway_protect_participant();

create or replace function public.ram_giveaway_prepare_referral()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.ram_giveaway_participants p
    where p.user_id = new.referred_user_id
      and (p.instagram_status = 'validated' or p.tiktok_status = 'validated')
  ) then
    new.status := 'validated';
    new.validated_at := coalesce(new.validated_at, now());
  end if;
  return new;
end;
$$;

drop trigger if exists ram_giveaway_referrals_prepare on public.ram_giveaway_referrals;
create trigger ram_giveaway_referrals_prepare
  before insert on public.ram_giveaway_referrals
  for each row execute function public.ram_giveaway_prepare_referral();

create or replace function public.ram_giveaway_sync_referral_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.instagram_status = 'validated' or new.tiktok_status = 'validated' then
    update public.ram_giveaway_referrals
    set status = 'validated',
        validated_at = coalesce(validated_at, now())
    where referred_user_id = new.user_id
      and status = 'pending';
  else
    update public.ram_giveaway_referrals
    set status = 'pending',
        validated_at = null
    where referred_user_id = new.user_id
      and status = 'validated';
  end if;
  return null;
end;
$$;

drop trigger if exists ram_giveaway_participants_sync_referral on public.ram_giveaway_participants;
create trigger ram_giveaway_participants_sync_referral
  after update on public.ram_giveaway_participants
  for each row execute function public.ram_giveaway_sync_referral_status();

create or replace function public.ram_giveaway_ensure_me(display_name text)
returns public.ram_giveaway_participants
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  existing public.ram_giveaway_participants;
  created public.ram_giveaway_participants;
  cleaned text := btrim(coalesce(display_name, ''));
  code text;
  attempt integer := 0;
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  select * into existing
  from public.ram_giveaway_participants
  where user_id = uid;
  if found then
    return existing;
  end if;

  if char_length(cleaned) < 2 then
    cleaned := 'Participante';
  end if;
  cleaned := left(cleaned, 80);

  loop
    attempt := attempt + 1;
    code := substr(md5(random()::text || clock_timestamp()::text || attempt::text || uid::text), 1, 8);
    begin
      insert into public.ram_giveaway_participants (user_id, display_name, referral_code)
      values (uid, cleaned, code)
      returning * into created;
      return created;
    exception when unique_violation then
      select * into existing
      from public.ram_giveaway_participants
      where user_id = uid;
      if found then
        return existing;
      end if;
      if attempt >= 5 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

create or replace function public.ram_giveaway_claim_referrer(code text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  referrer uuid;
  normalized text := lower(btrim(coalesce(code, '')));
begin
  if uid is null or normalized !~ '^[a-z0-9]{8}$' then
    return false;
  end if;

  select user_id into referrer
  from public.ram_giveaway_participants
  where referral_code = normalized;

  if referrer is null or referrer = uid then
    return false;
  end if;

  update public.ram_giveaway_participants
  set referred_by = referrer
  where user_id = uid
    and referred_by is null;

  if not found then
    return false;
  end if;

  insert into public.ram_giveaway_referrals (referrer_id, referred_user_id)
  values (referrer, uid)
  on conflict (referred_user_id) do nothing;

  return true;
end;
$$;

create or replace function public.ram_giveaway_my_referrals()
returns table (alias text, status text, created_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select public.ram_giveaway_alias(p.display_name) as alias,
         r.status,
         r.created_at
  from public.ram_giveaway_referrals r
  join public.ram_giveaway_participants p on p.user_id = r.referred_user_id
  where r.referrer_id = auth.uid()
  order by r.created_at desc
$$;

create or replace function public.ram_giveaway_lookup_inviter(code text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select public.ram_giveaway_alias(p.display_name)
  from public.ram_giveaway_participants p
  where p.referral_code = lower(btrim(coalesce(code, '')))
  limit 1
$$;

create or replace function public.ram_giveaway_public_board(row_limit integer default 20)
returns table (alias text, chances integer)
language sql
stable
security definer
set search_path = ''
as $$
  with scored as (
    select
      public.ram_giveaway_alias(p.display_name) as alias,
      public.ram_giveaway_chance_count(
        p.instagram_status,
        p.tiktok_status,
        coalesce((
          select count(*)::integer
          from public.ram_giveaway_referrals r
          where r.referrer_id = p.user_id
            and r.status = 'validated'
        ), 0)
      ) as chances,
      p.created_at
    from public.ram_giveaway_participants p
  )
  select scored.alias, scored.chances
  from scored
  where scored.chances > 0
  order by scored.chances desc, scored.created_at asc
  limit least(greatest(coalesce(row_limit, 20), 1), 50)
$$;

revoke all on function public.ram_giveaway_alias(text) from public;
revoke all on function public.ram_giveaway_chance_count(text, text, integer) from public;
revoke all on function public.ram_giveaway_protect_participant() from public;
revoke all on function public.ram_giveaway_prepare_referral() from public;
revoke all on function public.ram_giveaway_sync_referral_status() from public;
revoke all on function public.ram_giveaway_ensure_me(text) from public;
revoke all on function public.ram_giveaway_claim_referrer(text) from public;
revoke all on function public.ram_giveaway_my_referrals() from public;
revoke all on function public.ram_giveaway_lookup_inviter(text) from public;
revoke all on function public.ram_giveaway_public_board(integer) from public;

grant execute on function public.ram_giveaway_alias(text) to authenticated, service_role;
grant execute on function public.ram_giveaway_chance_count(text, text, integer) to authenticated, service_role;
grant execute on function public.ram_giveaway_protect_participant() to authenticated, service_role;
grant execute on function public.ram_giveaway_prepare_referral() to service_role;
grant execute on function public.ram_giveaway_sync_referral_status() to authenticated, service_role;
grant execute on function public.ram_giveaway_ensure_me(text) to authenticated;
grant execute on function public.ram_giveaway_claim_referrer(text) to authenticated;
grant execute on function public.ram_giveaway_my_referrals() to authenticated;
grant execute on function public.ram_giveaway_lookup_inviter(text) to anon, authenticated;
grant execute on function public.ram_giveaway_public_board(integer) to anon, authenticated, service_role;

alter table public.ram_giveaway_participants enable row level security;
alter table public.ram_giveaway_referrals enable row level security;

drop policy if exists "ram_giveaway_participants_select_own" on public.ram_giveaway_participants;
create policy "ram_giveaway_participants_select_own"
  on public.ram_giveaway_participants
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "ram_giveaway_participants_update_own" on public.ram_giveaway_participants;
create policy "ram_giveaway_participants_update_own"
  on public.ram_giveaway_participants
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "ram_giveaway_referrals_select_own" on public.ram_giveaway_referrals;
create policy "ram_giveaway_referrals_select_own"
  on public.ram_giveaway_referrals
  for select
  to authenticated
  using (
    (select auth.uid()) = referrer_id
    or (select auth.uid()) = referred_user_id
  );

revoke all on table public.ram_giveaway_participants from public, anon, authenticated, service_role;
revoke all on table public.ram_giveaway_referrals from public, anon, authenticated, service_role;

grant select, update on table public.ram_giveaway_participants to authenticated;
grant select, insert, update, delete on table public.ram_giveaway_participants to service_role;
grant select on table public.ram_giveaway_referrals to authenticated;
grant select, insert, update, delete on table public.ram_giveaway_referrals to service_role;

notify pgrst, 'reload schema';
