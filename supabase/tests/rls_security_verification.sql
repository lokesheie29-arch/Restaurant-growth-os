-- Transactional PostgreSQL RLS, Constraint, Trigger & RPC Security Verification
-- Safe to run against any environment: wrapped in BEGIN ... ROLLBACK

begin;

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '11111111-1111-4111-8111-111111111111',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'rls-test-a@example.com',
    'x',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Test Owner A","preferred_language":"ta"}',
    now(),
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'rls-test-b@example.com',
    'x',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Test Owner B","preferred_language":"en"}',
    now(),
    now()
  ),
  (
    '33333333-3333-4333-8333-333333333333',
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'rls-super-admin@example.com',
    'x',
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Platform Admin","preferred_language":"en"}',
    now(),
    now()
  );

update public.profiles
set is_super_admin = true
where id = '33333333-3333-4333-8333-333333333333';

do $$
declare
  v_uid_a uuid := '11111111-1111-4111-8111-111111111111';
  v_uid_b uuid := '22222222-2222-4222-8222-222222222222';
  v_uid_admin uuid := '33333333-3333-4333-8333-333333333333';
  v_rest_a public.restaurants;
  v_rest_b public.restaurants;
  v_dom_a public.restaurant_domains;
  v_count bigint;
  v_blocked boolean;
begin
  select count(*) into v_count
  from public.profiles
  where id in (v_uid_a, v_uid_b) and is_super_admin = false;
  if v_count <> 2 then
    raise exception 'Expected 2 auto-created non-admin profiles, got %', v_count;
  end if;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid_a::text, 'role', 'authenticated')::text, true);

  update public.profiles
  set full_name = 'Owner A Verified', phone = '+919876543210'
  where id = v_uid_a;

  v_rest_a := public.register_restaurant('Madras Spice', 'madras-spice-test', 'South Indian', 'Chennai', 'TN', '', '', 'ta');
  if v_rest_a.status <> 'active' or v_rest_a.subscription_tier <> 'starter' or v_rest_a.subscription_status <> 'trial' then
    raise exception 'Unexpected default restaurant fields';
  end if;

  select count(*) into v_count
  from public.restaurant_memberships
  where restaurant_id = v_rest_a.id and user_id = v_uid_a and role = 'owner' and status = 'active';
  if v_count <> 1 then
    raise exception 'Expected owner membership for Owner A';
  end if;

  v_dom_a := public.submit_restaurant_domain(v_rest_a.id, 'order.madrasspice.test', 'dns_txt', true);
  if v_dom_a.verification_status <> 'pending' then
    raise exception 'Expected pending domain status';
  end if;

  v_blocked := false;
  begin
    update public.profiles set is_super_admin = true where id = v_uid_a;
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'SECURITY FAILURE: Owner A escalated to is_super_admin!';
  end if;

  v_blocked := false;
  begin
    update public.restaurants set subscription_tier = 'enterprise', subscription_status = 'active' where id = v_rest_a.id;
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'SECURITY FAILURE: Owner A modified subscription fields!';
  end if;

  v_blocked := false;
  begin
    update public.restaurant_domains set verification_status = 'verified' where id = v_dom_a.id;
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'SECURITY FAILURE: Owner A self-verified domain!';
  end if;

  v_blocked := false;
  begin
    perform public.admin_update_restaurant_governance(v_rest_a.id, 'active', 'enterprise', 'active');
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'SECURITY FAILURE: Non-admin called admin_update_restaurant_governance!';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_uid_b::text, 'role', 'authenticated')::text, true);

  select count(*) into v_count from public.restaurants where id = v_rest_a.id;
  if v_count <> 0 then raise exception 'SECURITY FAILURE: Owner B read Restaurant A!'; end if;
  select count(*) into v_count from public.restaurant_domains where restaurant_id = v_rest_a.id;
  if v_count <> 0 then raise exception 'SECURITY FAILURE: Owner B read Domain A!'; end if;
  select count(*) into v_count from public.audit_logs where restaurant_id = v_rest_a.id;
  if v_count <> 0 then raise exception 'SECURITY FAILURE: Owner B read Audit Logs A!'; end if;

  v_blocked := false;
  begin
    perform public.register_restaurant('Copycat Spice', 'madras-spice-test');
  exception when unique_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'CONSTRAINT FAILURE: Duplicate slug was allowed!';
  end if;

  v_rest_b := public.register_restaurant('Coastal Curry', 'coastal-curry-test');

  v_blocked := false;
  begin
    perform public.submit_restaurant_domain(v_rest_b.id, 'order.madrasspice.test');
  exception when unique_violation then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'CONSTRAINT FAILURE: Duplicate custom domain was allowed!';
  end if;

  v_blocked := false;
  begin
    insert into public.restaurant_memberships (restaurant_id, user_id, role) values (v_rest_a.id, v_uid_b, 'owner');
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'SECURITY FAILURE: Owner B inserted membership into Restaurant A!';
  end if;

  v_blocked := false;
  begin
    perform public.submit_restaurant_domain(v_rest_a.id, 'hijack.madrasspice.test');
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then
    raise exception 'SECURITY FAILURE: Owner B submitted domain for Restaurant A!';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_uid_admin::text, 'role', 'authenticated')::text, true);
  v_rest_a := public.admin_update_restaurant_governance(v_rest_a.id, 'active', 'growth', 'active');
  if v_rest_a.subscription_tier <> 'growth' or v_rest_a.subscription_status <> 'active' then
    raise exception 'Super Admin governance update failed';
  end if;
  v_dom_a := public.admin_verify_domain(v_dom_a.id, 'verified', null);
  if v_dom_a.verification_status <> 'verified' or v_dom_a.verified_at is null then
    raise exception 'Super Admin domain verify failed';
  end if;

  perform set_config('role', 'anon', true);
  select count(*) into v_count from public.get_public_storefront('madras-spice-test', null);
  if v_count <> 1 then
    raise exception 'Expected public storefront lookup by slug to succeed';
  end if;
  select count(*) into v_count from public.get_public_storefront(null, 'order.madrasspice.test');
  if v_count <> 1 then
    raise exception 'Expected public storefront lookup by verified domain to succeed';
  end if;
end $$;

rollback;
