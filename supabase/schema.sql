-- GhLy-Home / Supabase schema
-- Run this whole file in Supabase SQL Editor once.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'USER',
  bind_code text not null unique default (
    'GL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
  ),
  partner_id uuid references public.profiles(id) on delete set null,
  avatar text not null default '',
  signature text not null default '',
  wallpaper text not null default '',
  info jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.private_profiles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  address text not null default ''
);

create table if not exists public.spaces (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  data jsonb not null default '{"diary":[],"timeline":[]}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references public.profiles(id) on delete cascade,
  user_b uuid not null references public.profiles(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_a, user_b)
);

alter table public.profiles enable row level security;
alter table public.private_profiles enable row level security;
alter table public.spaces enable row level security;
alter table public.couples enable row level security;

create or replace function public.current_partner_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select partner_id from public.profiles where id = auth.uid()
$$;

grant execute on function public.current_partner_id() to authenticated;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
for select to authenticated
using (
  id = auth.uid()
  or id = public.current_partner_id()
  or partner_id = auth.uid()
);

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
for insert to authenticated
with check (id = auth.uid());

drop policy if exists private_profiles_select on public.private_profiles;
create policy private_profiles_select on public.private_profiles
for select to authenticated using (user_id = auth.uid());

drop policy if exists private_profiles_insert on public.private_profiles;
create policy private_profiles_insert on public.private_profiles
for insert to authenticated with check (user_id = auth.uid());

drop policy if exists private_profiles_update on public.private_profiles;
create policy private_profiles_update on public.private_profiles
for update to authenticated using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists spaces_select on public.spaces;
create policy spaces_select on public.spaces
for select to authenticated
using (user_id = auth.uid() or user_id = public.current_partner_id());

drop policy if exists spaces_insert on public.spaces;
create policy spaces_insert on public.spaces
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists spaces_update on public.spaces;
create policy spaces_update on public.spaces
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists couples_select on public.couples;
create policy couples_select on public.couples
for select to authenticated
using (user_a = auth.uid() or user_b = auth.uid());

drop policy if exists couples_update on public.couples;
create policy couples_update on public.couples
for update to authenticated
using (user_a = auth.uid() or user_b = auth.uid())
with check (user_a = auth.uid() or user_b = auth.uid());

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.private_profiles to authenticated;
grant select, insert, update on public.spaces to authenticated;
grant select, update on public.couples to authenticated;

-- New auth user -> profile
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1), 'USER')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- One round-trip bootstrap: own profile, partner, spaces, couple, private address.
create or replace function public.get_home_state()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  p public.profiles;
  partner public.profiles;
  os public.spaces;
  ps public.spaces;
  c public.couples;
  addr text;
begin
  if me is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select * into p from public.profiles where id = me;
  if p.id is null then
    insert into public.profiles (id, display_name)
    values (me, 'USER')
    on conflict (id) do nothing;
    select * into p from public.profiles where id = me;
  end if;

  select * into os from public.spaces where user_id = me;
  if os.user_id is null then
    insert into public.spaces (user_id, data)
    values (me, '{"diary":[],"timeline":[]}'::jsonb)
    on conflict (user_id) do nothing;
    select * into os from public.spaces where user_id = me;
  end if;

  select address into addr from public.private_profiles where user_id = me;

  if p.partner_id is not null then
    select * into partner from public.profiles where id = p.partner_id;
    select * into ps from public.spaces where user_id = p.partner_id;
    select * into c from public.couples
      where (user_a = me and user_b = p.partner_id)
         or (user_b = me and user_a = p.partner_id)
      limit 1;
  end if;

  return jsonb_build_object(
    'profile', to_jsonb(p),
    'private_address', coalesce(addr, ''),
    'partner', case when partner.id is null then null else to_jsonb(partner) end,
    'space', coalesce(to_jsonb(os), '{}'::jsonb),
    'partner_space', case when ps.user_id is null then null else to_jsonb(ps) end,
    'couple', case when c.id is null then null else to_jsonb(c) end
  );
end;
$$;

grant execute on function public.get_home_state() to authenticated;

-- Bind two users by code
create or replace function public.bind_partner(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  target uuid;
  a uuid;
  b uuid;
begin
  if me is null then
    raise exception 'NOT_AUTHENTICATED';
  end if;

  select id into target
  from public.profiles
  where bind_code = upper(trim(p_code)) and id <> me;

  if target is null then
    raise exception 'INVALID_BIND_CODE';
  end if;

  if exists (select 1 from public.profiles where id = me and partner_id is not null) then
    raise exception 'ALREADY_BOUND';
  end if;

  if exists (select 1 from public.profiles where id = target and partner_id is not null) then
    raise exception 'TARGET_ALREADY_BOUND';
  end if;

  if me < target then
    a := me; b := target;
  else
    a := target; b := me;
  end if;

  insert into public.couples (user_a, user_b, data)
  values (a, b, '{}'::jsonb)
  on conflict (user_a, user_b) do nothing;

  update public.profiles set partner_id = target where id = me;
  update public.profiles set partner_id = me where id = target;

  return target;
end;
$$;

grant execute on function public.bind_partner(text) to authenticated;

-- Partner address is stored separately; reveal only with the partner's bind code.
create or replace function public.reveal_partner_address(p_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  partner uuid;
  address text;
begin
  if me is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select partner_id into partner from public.profiles where id = me;
  if partner is null then raise exception 'NOT_BOUND'; end if;
  if not exists (
    select 1 from public.profiles
    where id = partner and bind_code = upper(trim(p_code))
  ) then
    raise exception 'INVALID_CODE';
  end if;
  select pp.address into address
  from public.private_profiles pp
  where pp.user_id = partner;
  return coalesce(address, '');
end;
$$;

grant execute on function public.reveal_partner_address(text) to authenticated;

alter table public.couples replica identity full;
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'couples'
  ) then
    alter publication supabase_realtime add table public.couples;
  end if;
end $$;
