-- Migration 0003: Custom domains, DNS verification protection, and immutable audit logs
-- Restaurant Growth OS - Phase 1

create table if not exists public.restaurant_domains (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  domain text not null check (
    char_length(domain) between 4 and 253
    and domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'
  ),
  is_primary boolean not null default false,
  verification_status text not null default 'pending' check (
    verification_status in ('pending', 'verifying', 'verified', 'failed')
  ),
  verification_method text not null default 'dns_txt' check (
    verification_method in ('dns_txt', 'cname')
  ),
  verification_token text not null default ('rgos-verify=' || replace(gen_random_uuid()::text, '-', '')),
  expected_cname text not null default 'cname.vercel-dns.com',
  last_checked_at timestamptz,
  verified_at timestamptz,
  failure_reason text,
  submitted_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint restaurant_domains_domain_unique unique (domain)
);

create unique index if not exists restaurant_domains_domain_lower_unique_idx
  on public.restaurant_domains (lower(domain));
create unique index if not exists restaurant_domains_single_primary_idx
  on public.restaurant_domains (restaurant_id)
  where is_primary = true;
create index if not exists restaurant_domains_restaurant_id_idx
  on public.restaurant_domains (restaurant_id);
create index if not exists restaurant_domains_submitted_by_idx
  on public.restaurant_domains (submitted_by);
create index if not exists restaurant_domains_status_idx
  on public.restaurant_domains (verification_status);

alter table public.restaurant_domains enable row level security;

-- Trigger: prevent tenant owners from self-verifying domains directly
create or replace function private.protect_domain_verification_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_privileged_db_context() or private.is_super_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.restaurant_id is distinct from old.restaurant_id
     or new.domain is distinct from old.domain
     or new.verification_status is distinct from old.verification_status
     or new.verification_token is distinct from old.verification_token
     or new.expected_cname is distinct from old.expected_cname
     or new.verified_at is distinct from old.verified_at
     or new.last_checked_at is distinct from old.last_checked_at
     or new.failure_reason is distinct from old.failure_reason
     or new.submitted_by is distinct from old.submitted_by then
    raise exception 'Unauthorized modification of domain verification fields'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_domains_protect_verification on public.restaurant_domains;
create trigger trg_domains_protect_verification
  before update on public.restaurant_domains
  for each row
  execute function private.protect_domain_verification_fields();

drop trigger if exists trg_domains_updated_at on public.restaurant_domains;
create trigger trg_domains_updated_at
  before update on public.restaurant_domains
  for each row
  execute function public.set_updated_at();

-- RLS policies for public.restaurant_domains
-- Note: Direct client INSERT disabled; submission uses submit_restaurant_domain RPC.
drop policy if exists "domains_select_member" on public.restaurant_domains;
create policy "domains_select_member"
  on public.restaurant_domains
  for select
  to authenticated
  using ((select private.is_restaurant_member(restaurant_id)));

drop policy if exists "domains_select_super_admin" on public.restaurant_domains;
create policy "domains_select_super_admin"
  on public.restaurant_domains
  for select
  to authenticated
  using ((select private.is_super_admin()));

drop policy if exists "domains_update_owner" on public.restaurant_domains;
create policy "domains_update_owner"
  on public.restaurant_domains
  for update
  to authenticated
  using ((select private.is_restaurant_owner(restaurant_id)))
  with check ((select private.is_restaurant_owner(restaurant_id)));

drop policy if exists "domains_update_super_admin" on public.restaurant_domains;
create policy "domains_update_super_admin"
  on public.restaurant_domains
  for update
  to authenticated
  using ((select private.is_super_admin()))
  with check ((select private.is_super_admin()));

drop policy if exists "domains_delete_owner" on public.restaurant_domains;
create policy "domains_delete_owner"
  on public.restaurant_domains
  for delete
  to authenticated
  using ((select private.is_restaurant_owner(restaurant_id)));

drop policy if exists "domains_delete_super_admin" on public.restaurant_domains;
create policy "domains_delete_super_admin"
  on public.restaurant_domains
  for delete
  to authenticated
  using ((select private.is_super_admin()));

-- Immutable security & governance audit logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  restaurant_id uuid references public.restaurants(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_restaurant_id_idx on public.audit_logs (restaurant_id);
create index if not exists audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_action_idx on public.audit_logs (action);

alter table public.audit_logs enable row level security;

-- Helper for server-side / RPC audit insertion
create or replace function private.write_audit_log(
  p_actor_id uuid,
  p_restaurant_id uuid,
  p_action text,
  p_target_type text,
  p_target_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (
    actor_id,
    restaurant_id,
    action,
    target_type,
    target_id,
    metadata
  )
  values (
    p_actor_id,
    p_restaurant_id,
    p_action,
    p_target_type,
    p_target_id,
    coalesce(p_metadata, '{}'::jsonb)
  );
end;
$$;

revoke all on function private.write_audit_log(uuid, uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function private.write_audit_log(uuid, uuid, text, text, text, jsonb) to postgres, service_role;

-- RLS policies for public.audit_logs (read-only for authorized viewers; no client INSERT/UPDATE/DELETE)
drop policy if exists "audit_logs_select_owner" on public.audit_logs;
create policy "audit_logs_select_owner"
  on public.audit_logs
  for select
  to authenticated
  using (
    restaurant_id is not null
    and (select private.is_restaurant_owner(restaurant_id))
  );

drop policy if exists "audit_logs_select_super_admin" on public.audit_logs;
create policy "audit_logs_select_super_admin"
  on public.audit_logs
  for select
  to authenticated
  using ((select private.is_super_admin()));
