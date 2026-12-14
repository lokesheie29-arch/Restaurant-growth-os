-- Migration 0002: Multi-tenant restaurants, memberships, and protected subscription fields
-- Restaurant Growth OS - Phase 1

create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  slug text not null check (
    char_length(slug) between 3 and 63
    and slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  description text not null default '',
  cuisine_type text not null default '',
  contact_email text not null default '',
  contact_phone text not null default '',
  city text not null default '',
  state text not null default '',
  country text not null default 'IN',
  default_language text not null default 'en' check (default_language in ('en', 'ta')),
  -- Governance & subscription fields (strictly protected from tenant self-modification)
  status text not null default 'active' check (status in ('pending_review', 'active', 'suspended', 'archived')),
  subscription_tier text not null default 'starter' check (subscription_tier in ('starter', 'growth', 'enterprise')),
  subscription_status text not null default 'trial' check (subscription_status in ('trial', 'active', 'past_due', 'canceled')),
  trial_ends_at timestamptz not null default (now() + interval '14 days'),
  -- Future-phase Razorpay onboarding readiness metadata (no payment processing in Phase 1)
  razorpay_onboarding_status text not null default 'not_started' check (
    razorpay_onboarding_status in ('not_started', 'pending', 'connected')
  ),
  razorpay_account_label text not null default '',
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint restaurants_slug_unique unique (slug)
);

create unique index if not exists restaurants_slug_lower_unique_idx
  on public.restaurants (lower(slug));
create index if not exists restaurants_created_by_idx
  on public.restaurants (created_by);
create index if not exists restaurants_status_idx
  on public.restaurants (status);

create table if not exists public.restaurant_memberships (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role in ('owner', 'manager', 'staff')),
  status text not null default 'active' check (status in ('active', 'invited', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint restaurant_memberships_unique_member unique (restaurant_id, user_id)
);

create index if not exists restaurant_memberships_restaurant_id_idx
  on public.restaurant_memberships (restaurant_id);
create index if not exists restaurant_memberships_user_id_idx
  on public.restaurant_memberships (user_id);
create index if not exists restaurant_memberships_active_lookup_idx
  on public.restaurant_memberships (user_id, restaurant_id, role)
  where status = 'active';

alter table public.restaurants enable row level security;
alter table public.restaurant_memberships enable row level security;

-- Private RLS helper functions (bound to auth.uid())
create or replace function private.is_restaurant_member(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.restaurant_memberships
    where restaurant_id = p_restaurant_id
      and user_id = (select auth.uid())
      and status = 'active'
  );
$$;

create or replace function private.is_restaurant_owner(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.restaurant_memberships
    where restaurant_id = p_restaurant_id
      and user_id = (select auth.uid())
      and role = 'owner'
      and status = 'active'
  );
$$;

revoke all on function private.is_restaurant_member(uuid) from public, anon;
revoke all on function private.is_restaurant_owner(uuid) from public, anon;
grant execute on function private.is_restaurant_member(uuid) to authenticated, service_role;
grant execute on function private.is_restaurant_owner(uuid) to authenticated, service_role;

-- Trigger: protect tenant status, subscription tier/status, and ownership metadata
create or replace function private.protect_restaurant_protected_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_privileged_db_context() or private.is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.created_by is distinct from old.created_by
     or new.status is distinct from old.status
     or new.subscription_tier is distinct from old.subscription_tier
     or new.subscription_status is distinct from old.subscription_status
     or new.trial_ends_at is distinct from old.trial_ends_at
     or new.razorpay_onboarding_status is distinct from old.razorpay_onboarding_status then
    raise exception 'Unauthorized modification of protected tenant status or subscription fields'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_restaurants_protect_fields on public.restaurants;
create trigger trg_restaurants_protect_fields
  before update on public.restaurants
  for each row
  execute function private.protect_restaurant_protected_fields();

drop trigger if exists trg_restaurants_updated_at on public.restaurants;
create trigger trg_restaurants_updated_at
  before update on public.restaurants
  for each row
  execute function public.set_updated_at();

drop trigger if exists trg_memberships_updated_at on public.restaurant_memberships;
create trigger trg_memberships_updated_at
  before update on public.restaurant_memberships
  for each row
  execute function public.set_updated_at();

-- RLS policies for public.restaurants
-- Note: No direct INSERT or DELETE for authenticated users; onboarding uses register_restaurant RPC.
drop policy if exists "restaurants_select_member" on public.restaurants;
create policy "restaurants_select_member"
  on public.restaurants
  for select
  to authenticated
  using ((select private.is_restaurant_member(id)));

drop policy if exists "restaurants_select_super_admin" on public.restaurants;
create policy "restaurants_select_super_admin"
  on public.restaurants
  for select
  to authenticated
  using ((select private.is_super_admin()));

drop policy if exists "restaurants_update_owner" on public.restaurants;
create policy "restaurants_update_owner"
  on public.restaurants
  for update
  to authenticated
  using ((select private.is_restaurant_owner(id)))
  with check ((select private.is_restaurant_owner(id)));

drop policy if exists "restaurants_update_super_admin" on public.restaurants;
create policy "restaurants_update_super_admin"
  on public.restaurants
  for update
  to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));

-- RLS policies for public.restaurant_memberships
-- Note: Direct client INSERT/UPDATE/DELETE disabled to prevent self-assignment or role escalation.
drop policy if exists "memberships_select_own" on public.restaurant_memberships;
create policy "memberships_select_own"
  on public.restaurant_memberships
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "memberships_select_restaurant_owner" on public.restaurant_memberships;
create policy "memberships_select_restaurant_owner"
  on public.restaurant_memberships
  for select
  to authenticated
  using ((select private.is_restaurant_owner(restaurant_id)));

drop policy if exists "memberships_select_super_admin" on public.restaurant_memberships;
create policy "memberships_select_super_admin"
  on public.restaurant_memberships
  for select
  to authenticated
  using ((select private.is_super_admin()));
