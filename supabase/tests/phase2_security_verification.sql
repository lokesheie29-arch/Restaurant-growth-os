-- Transactional PostgreSQL Phase 2 Security, Pricing, RLS & Razorpay Verification
-- Safe to run against any environment: wrapped in BEGIN ... ROLLBACK

begin;

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password,
  email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  ('11111111-1111-4111-8111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p2-a@example.com', 'x', now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Owner A"}', now(), now()),
  ('22222222-2222-4222-8222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'p2-b@example.com', 'x', now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Owner B"}', now(), now());

do $$
declare
  v_uid_a uuid := '11111111-1111-4111-8111-111111111111';
  v_uid_b uuid := '22222222-2222-4222-8222-222222222222';
  v_rest_a public.restaurants;
  v_rest_b public.restaurants;
  v_cat_a uuid;
  v_item_a uuid;
  v_item_b uuid;
  v_order jsonb;
  v_order_id uuid;
  v_token text;
  v_blocked boolean;
  v_count bigint;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid_a::text, 'role', 'authenticated')::text, true);

  v_rest_a := public.register_restaurant('Phase2 Kitchen A', 'p2-kitchen-a');

  insert into public.menu_categories (restaurant_id, name_en, name_ta, sort_order)
  values (v_rest_a.id, 'Dosa & Idli', 'தோசை & இட்லி', 1)
  returning id into v_cat_a;

  insert into public.menu_items (restaurant_id, category_id, name_en, name_ta, price_paise, is_veg)
  values (v_rest_a.id, v_cat_a, 'Ghee Roast', 'நெய் ரோஸ்ட்', 15000, true)
  returning id into v_item_a;

  v_blocked := false;
  begin
    update public.restaurants set razorpay_onboarding_status = 'connected', razorpay_key_id = 'rzp_test_hack' where id = v_rest_a.id;
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'SECURITY FAILURE: Direct razorpay_onboarding_status forged!'; end if;

  v_rest_a := public.save_restaurant_razorpay_config(v_rest_a.id, 'rzp_test_AbCdEf123456', 'secret_xyz_999', 'whsec_123', 'test', 'Aroma Razorpay', true, true);
  if v_rest_a.razorpay_onboarding_status <> 'connected' or v_rest_a.razorpay_key_id <> 'rzp_test_AbCdEf123456' then
    raise exception 'Expected connected Razorpay status';
  end if;

  v_blocked := false;
  begin
    perform * from public.server_get_razorpay_credentials(v_rest_a.id);
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'SECURITY FAILURE: Authenticated user called server_get_razorpay_credentials!'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_uid_b::text, 'role', 'authenticated')::text, true);
  v_rest_b := public.register_restaurant('Phase2 Kitchen B', 'p2-kitchen-b');
  insert into public.menu_items (restaurant_id, name_en, price_paise) values (v_rest_b.id, 'Cheap Item', 100) returning id into v_item_b;

  select count(*) into v_count from public.menu_items where restaurant_id = v_rest_a.id;
  if v_count <> 0 then raise exception 'SECURITY FAILURE: Owner B read Restaurant A menu!'; end if;

  v_blocked := false;
  begin
    insert into public.menu_items (restaurant_id, name_en, price_paise) values (v_rest_a.id, 'Hijack Item', 100);
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'SECURITY FAILURE: Owner B inserted into Restaurant A menu!'; end if;

  perform set_config('role', 'anon', true);

  v_blocked := false;
  begin
    perform public.create_customer_order(v_rest_a.id, 'Customer', '+919999988888', 'pickup', '', '', 'pay_at_counter', jsonb_build_array(jsonb_build_object('menu_item_id', v_item_b, 'quantity', 1)));
  exception when sqlstate '22023' then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'SECURITY FAILURE: Cross-tenant menu item allowed in order!'; end if;

  v_order := public.create_customer_order(
    v_rest_a.id,
    'Karthik',
    '+919840012345',
    'dine_in',
    'Table 4',
    'Extra sambar',
    'pay_at_counter',
    jsonb_build_array(jsonb_build_object('menu_item_id', v_item_a, 'quantity', 2))
  );
  if (v_order ->> 'subtotal_paise')::integer <> 30000 or (v_order ->> 'tax_paise')::integer <> 1500 or (v_order ->> 'total_paise')::integer <> 31500 then
    raise exception 'PRICING FAILURE: Unexpected order totals %', v_order;
  end if;

  v_order_id := (v_order ->> 'order_id')::uuid;
  v_token := v_order ->> 'tracking_token';

  if public.get_public_order_status(v_order_id, 'wrong-token') is not null then
    raise exception 'SECURITY FAILURE: Order leaked with wrong tracking token!';
  end if;
  if public.get_public_order_status(v_order_id, v_token) is null then
    raise exception 'Expected order status for valid tracking token';
  end if;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid_b::text, 'role', 'authenticated')::text, true);
  v_blocked := false;
  begin
    perform public.update_order_status(v_order_id, 'confirmed');
  exception when sqlstate '42501' then
    v_blocked := true;
  end;
  if not v_blocked then raise exception 'SECURITY FAILURE: Owner B updated Restaurant A order!'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', v_uid_a::text, 'role', 'authenticated')::text, true);
  perform public.update_order_status(v_order_id, 'confirmed');
end $$;

rollback;
