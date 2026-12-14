-- Migration 0004: Secure onboarding, domain verification, governance, and public storefront RPCs
-- Restaurant Growth OS - Phase 1

-- 1. Self-service tenant creation RPC (atomic restaurant + owner membership + audit log)
create or replace function public.register_restaurant(
  p_name text,
  p_slug text,
  p_cuisine_type text default '',
  p_city text default '',
  p_state text default '',
  p_contact_email text default '',
  p_contact_phone text default '',
  p_default_language text default 'en'
)
returns public.restaurants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_user_email text;
  v_slug text;
  v_lang text;
  v_restaurant public.restaurants;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Authentication required to register a restaurant'
      using errcode = '42501';
  end if;

  v_slug := lower(trim(coalesce(p_slug, '')));
  if char_length(v_slug) < 3 or char_length(v_slug) > 63
     or v_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception 'Invalid restaurant slug. Use 3-63 lowercase letters, numbers, and hyphens.'
      using errcode = '22023';
  end if;

  v_lang := case when p_default_language in ('en', 'ta') then p_default_language else 'en' end;

  select email into v_user_email from auth.users where id = v_uid;

  -- Ensure profile row exists without touching privileged fields
  insert into public.profiles (id, email, full_name, preferred_language, is_super_admin)
  values (v_uid, coalesce(v_user_email, ''), '', v_lang, false)
  on conflict (id) do nothing;

  insert into public.restaurants (
    name,
    slug,
    cuisine_type,
    city,
    state,
    contact_email,
    contact_phone,
    default_language,
    status,
    subscription_tier,
    subscription_status,
    razorpay_onboarding_status,
    created_by
  )
  values (
    trim(coalesce(p_name, '')),
    v_slug,
    trim(coalesce(p_cuisine_type, '')),
    trim(coalesce(p_city, '')),
    trim(coalesce(p_state, '')),
    coalesce(nullif(trim(p_contact_email), ''), coalesce(v_user_email, '')),
    trim(coalesce(p_contact_phone, '')),
    v_lang,
    'active',
    'starter',
    'trial',
    'not_started',
    v_uid
  )
  returning * into v_restaurant;

  insert into public.restaurant_memberships (
    restaurant_id,
    user_id,
    role,
    status
  )
  values (
    v_restaurant.id,
    v_uid,
    'owner',
    'active'
  );

  perform private.write_audit_log(
    v_uid,
    v_restaurant.id,
    'restaurant.registered',
    'restaurant',
    v_restaurant.id::text,
    jsonb_build_object(
      'slug', v_restaurant.slug,
      'name', v_restaurant.name,
      'subscription_tier', v_restaurant.subscription_tier,
      'subscription_status', v_restaurant.subscription_status
    )
  );

  return v_restaurant;
end;
$$;

revoke all on function public.register_restaurant(text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.register_restaurant(text, text, text, text, text, text, text, text) to authenticated;

-- 2. Custom domain submission RPC (validates tenant ownership server-side)
create or replace function public.submit_restaurant_domain(
  p_restaurant_id uuid,
  p_domain text,
  p_verification_method text default 'dns_txt',
  p_is_primary boolean default false
)
returns public.restaurant_domains
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_domain text;
  v_method text;
  v_record public.restaurant_domains;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

  if not private.is_restaurant_owner(p_restaurant_id) and not private.is_super_admin() then
    raise exception 'Only the restaurant owner can submit domains for this restaurant'
      using errcode = '42501';
  end if;

  v_domain := lower(trim(coalesce(p_domain, '')));
  v_domain := regexp_replace(v_domain, '^https?://', '');
  v_domain := regexp_replace(v_domain, '/.*$', '');
  v_domain := regexp_replace(v_domain, ':[0-9]+$', '');

  if char_length(v_domain) < 4 or char_length(v_domain) > 253
     or v_domain !~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$' then
    raise exception 'Invalid custom domain format'
      using errcode = '22023';
  end if;

  v_method := case when p_verification_method in ('dns_txt', 'cname') then p_verification_method else 'dns_txt' end;

  if p_is_primary then
    update public.restaurant_domains
    set is_primary = false
    where restaurant_id = p_restaurant_id and is_primary = true;
  end if;

  insert into public.restaurant_domains (
    restaurant_id,
    domain,
    is_primary,
    verification_status,
    verification_method,
    submitted_by
  )
  values (
    p_restaurant_id,
    v_domain,
    coalesce(p_is_primary, false),
    'pending',
    v_method,
    v_uid
  )
  returning * into v_record;

  perform private.write_audit_log(
    v_uid,
    p_restaurant_id,
    'domain.submitted',
    'restaurant_domain',
    v_record.id::text,
    jsonb_build_object(
      'domain', v_record.domain,
      'verification_method', v_record.verification_method,
      'is_primary', v_record.is_primary
    )
  );

  return v_record;
end;
$$;

revoke all on function public.submit_restaurant_domain(uuid, text, text, boolean) from public, anon;
grant execute on function public.submit_restaurant_domain(uuid, text, text, boolean) to authenticated;

-- 3. Owner verification check request RPC (moves status to 'verifying' and logs audit)
create or replace function public.request_domain_verification(
  p_domain_id uuid
)
returns public.restaurant_domains
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_record public.restaurant_domains;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

  select * into v_record from public.restaurant_domains where id = p_domain_id;
  if not found then
    raise exception 'Domain record not found'
      using errcode = 'P0002';
  end if;

  if not private.is_restaurant_owner(v_record.restaurant_id) and not private.is_super_admin() then
    raise exception 'Unauthorized to verify this domain'
      using errcode = '42501';
  end if;

  if v_record.verification_status = 'verified' then
    return v_record;
  end if;

  update public.restaurant_domains
  set
    verification_status = 'verifying',
    last_checked_at = now(),
    failure_reason = null
  where id = p_domain_id
  returning * into v_record;

  perform private.write_audit_log(
    v_uid,
    v_record.restaurant_id,
    'domain.verification_requested',
    'restaurant_domain',
    v_record.id::text,
    jsonb_build_object('domain', v_record.domain)
  );

  return v_record;
end;
$$;

revoke all on function public.request_domain_verification(uuid) from public, anon;
grant execute on function public.request_domain_verification(uuid) to authenticated;

-- 4. Set primary domain RPC (owner-only)
create or replace function public.set_primary_restaurant_domain(
  p_domain_id uuid
)
returns public.restaurant_domains
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_record public.restaurant_domains;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Authentication required'
      using errcode = '42501';
  end if;

  select * into v_record from public.restaurant_domains where id = p_domain_id;
  if not found then
    raise exception 'Domain record not found'
      using errcode = 'P0002';
  end if;

  if not private.is_restaurant_owner(v_record.restaurant_id) and not private.is_super_admin() then
    raise exception 'Unauthorized'
      using errcode = '42501';
  end if;

  update public.restaurant_domains
  set is_primary = false
  where restaurant_id = v_record.restaurant_id
    and is_primary = true
    and id <> p_domain_id;

  update public.restaurant_domains
  set is_primary = true
  where id = p_domain_id
  returning * into v_record;

  perform private.write_audit_log(
    v_uid,
    v_record.restaurant_id,
    'domain.primary_updated',
    'restaurant_domain',
    v_record.id::text,
    jsonb_build_object('domain', v_record.domain)
  );

  return v_record;
end;
$$;

revoke all on function public.set_primary_restaurant_domain(uuid) from public, anon;
grant execute on function public.set_primary_restaurant_domain(uuid) to authenticated;

-- 5. Super Admin governance RPC for tenant status & subscriptions
create or replace function public.admin_update_restaurant_governance(
  p_restaurant_id uuid,
  p_status text default null,
  p_subscription_tier text default null,
  p_subscription_status text default null
)
returns public.restaurants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_before public.restaurants;
  v_after public.restaurants;
begin
  v_uid := (select auth.uid());
  if v_uid is null or not private.is_super_admin() then
    raise exception 'Super Admin privileges required'
      using errcode = '42501';
  end if;

  select * into v_before from public.restaurants where id = p_restaurant_id;
  if not found then
    raise exception 'Restaurant not found'
      using errcode = 'P0002';
  end if;

  update public.restaurants
  set
    status = coalesce(p_status, status),
    subscription_tier = coalesce(p_subscription_tier, subscription_tier),
    subscription_status = coalesce(p_subscription_status, subscription_status)
  where id = p_restaurant_id
  returning * into v_after;

  perform private.write_audit_log(
    v_uid,
    v_after.id,
    'admin.restaurant_governance_updated',
    'restaurant',
    v_after.id::text,
    jsonb_build_object(
      'before', jsonb_build_object(
        'status', v_before.status,
        'subscription_tier', v_before.subscription_tier,
        'subscription_status', v_before.subscription_status
      ),
      'after', jsonb_build_object(
        'status', v_after.status,
        'subscription_tier', v_after.subscription_tier,
        'subscription_status', v_after.subscription_status
      )
    )
  );

  return v_after;
end;
$$;

revoke all on function public.admin_update_restaurant_governance(uuid, text, text, text) from public, anon;
grant execute on function public.admin_update_restaurant_governance(uuid, text, text, text) to authenticated;

-- 6. Super Admin domain verification RPC
create or replace function public.admin_verify_domain(
  p_domain_id uuid,
  p_verification_status text,
  p_failure_reason text default null
)
returns public.restaurant_domains
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_record public.restaurant_domains;
begin
  v_uid := (select auth.uid());
  if v_uid is null or not private.is_super_admin() then
    raise exception 'Super Admin privileges required'
      using errcode = '42501';
  end if;

  if p_verification_status not in ('pending', 'verifying', 'verified', 'failed') then
    raise exception 'Invalid verification status'
      using errcode = '22023';
  end if;

  update public.restaurant_domains
  set
    verification_status = p_verification_status,
    last_checked_at = now(),
    verified_at = case when p_verification_status = 'verified' then now() else null end,
    failure_reason = case when p_verification_status = 'failed' then nullif(trim(coalesce(p_failure_reason, '')), '') else null end
  where id = p_domain_id
  returning * into v_record;

  if not found then
    raise exception 'Domain record not found'
      using errcode = 'P0002';
  end if;

  perform private.write_audit_log(
    v_uid,
    v_record.restaurant_id,
    'admin.domain_verification_updated',
    'restaurant_domain',
    v_record.id::text,
    jsonb_build_object(
      'domain', v_record.domain,
      'verification_status', v_record.verification_status,
      'failure_reason', v_record.failure_reason
    )
  );

  return v_record;
end;
$$;

revoke all on function public.admin_verify_domain(uuid, text, text) from public, anon;
grant execute on function public.admin_verify_domain(uuid, text, text) to authenticated;

-- 7. Public storefront resolver (returns ONLY public-safe fields for active restaurants)
create or replace function public.get_public_storefront(
  p_slug text default null,
  p_domain text default null
)
returns table (
  id uuid,
  name text,
  slug text,
  description text,
  cuisine_type text,
  city text,
  state text,
  country text,
  default_language text,
  status text,
  primary_domain text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id,
    r.name,
    r.slug,
    r.description,
    r.cuisine_type,
    r.city,
    r.state,
    r.country,
    r.default_language,
    r.status,
    (
      select d.domain
      from public.restaurant_domains d
      where d.restaurant_id = r.id
        and d.verification_status = 'verified'
      order by d.is_primary desc, d.created_at asc
      limit 1
    ) as primary_domain
  from public.restaurants r
  where r.status = 'active'
    and (
      (p_slug is not null and lower(r.slug) = lower(trim(p_slug)))
      or (
        p_domain is not null
        and exists (
          select 1
          from public.restaurant_domains d2
          where d2.restaurant_id = r.id
            and lower(d2.domain) = lower(trim(p_domain))
            and d2.verification_status = 'verified'
        )
      )
    )
  limit 1;
$$;

revoke all on function public.get_public_storefront(text, text) from public;
grant execute on function public.get_public_storefront(text, text) to anon, authenticated;
