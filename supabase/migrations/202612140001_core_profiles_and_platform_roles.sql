-- Migration 0001: Core user profiles, private security schema, and platform role guards
-- Restaurant Growth OS - Phase 1

create schema if not exists private;

revoke all on schema private from public;
grant usage on schema private to authenticated;
grant usage on schema private to service_role;

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- User profiles table linked 1:1 with auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text not null default '',
  preferred_language text not null default 'en' check (preferred_language in ('en', 'ta')),
  is_super_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_email_idx on public.profiles (lower(email));
create index if not exists profiles_super_admin_idx on public.profiles (is_super_admin) where is_super_admin = true;

alter table public.profiles enable row level security;

-- Helper: returns true only when running in a privileged database or service-role context
create or replace function private.is_privileged_db_context()
returns boolean
language sql
stable
set search_path = ''
as $$
  select
    current_user in ('postgres', 'supabase_admin', 'service_role')
    or coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role';
$$;

grant execute on function private.is_privileged_db_context() to authenticated, service_role;

-- Helper: checks if the current authenticated user is a platform Super Admin
create or replace function private.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and is_super_admin = true
  );
$$;

revoke all on function private.is_super_admin() from public, anon;
grant execute on function private.is_super_admin() to authenticated, service_role;

-- Trigger: prevent privilege escalation (is_super_admin self-assignment)
create or replace function private.protect_profile_privileged_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.is_super_admin = true and not private.is_privileged_db_context() then
      raise exception 'Self-assignment of super admin privileges is forbidden'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.id is distinct from old.id then
      raise exception 'Profile id cannot be modified'
        using errcode = '42501';
    end if;

    if new.is_super_admin is distinct from old.is_super_admin
       and not private.is_privileged_db_context() then
      raise exception 'Unauthorized modification of platform administrator privileges'
        using errcode = '42501';
    end if;
    return new;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_privileged on public.profiles;
create trigger trg_profiles_protect_privileged
  before insert or update on public.profiles
  for each row
  execute function private.protect_profile_privileged_fields();

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();

-- Auto-create profile when a new auth user signs up
create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
  v_lang text;
begin
  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), '');
  v_lang := case
    when (new.raw_user_meta_data ->> 'preferred_language') in ('en', 'ta')
      then new.raw_user_meta_data ->> 'preferred_language'
    else 'en'
  end;

  insert into public.profiles (id, email, full_name, preferred_language, is_super_admin)
  values (
    new.id,
    coalesce(new.email, ''),
    v_full_name,
    v_lang,
    false
  )
  on conflict (id) do update
    set email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_auth_user();

-- RLS policies for public.profiles
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "profiles_select_super_admin" on public.profiles;
create policy "profiles_select_super_admin"
  on public.profiles
  for select
  to authenticated
  using ((select private.is_super_admin()));

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check (
    (select auth.uid()) = id
    and is_super_admin = false
  );

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and is_super_admin = (select private.is_super_admin())
  );
