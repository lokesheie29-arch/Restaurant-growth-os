-- Migration 0006: Phase 2 Per-Tenant Razorpay Credentials (Private Schema) & Ordering RPCs
-- Restaurant Growth OS - Phase 2

-- Server-only Razorpay credentials per restaurant (NEVER exposed via PostgREST)
create table if not exists private.restaurant_razorpay_credentials (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  key_id text not null,
  key_secret text not null,
  webhook_secret text not null default '',
  mode text not null default 'test' check (mode in ('test', 'live')),
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

revoke all on table private.restaurant_razorpay_credentials from public, anon, authenticated;
grant select, insert, update, delete on table private.restaurant_razorpay_credentials to service_role;

drop trigger if exists trg_razorpay_creds_updated_at on private.restaurant_razorpay_credentials;
create trigger trg_razorpay_creds_updated_at
  before update on private.restaurant_razorpay_credentials
  for each row
  execute function public.set_updated_at();

-- Helper for server-side API (service_role only) to fetch credentials cleanly
create or replace function public.server_get_razorpay_credentials(p_restaurant_id uuid)
returns table (
  restaurant_id uuid,
  key_id text,
  key_secret text,
  webhook_secret text,
  mode text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.restaurant_id,
    c.key_id,
    c.key_secret,
    c.webhook_secret,
    c.mode
  from private.restaurant_razorpay_credentials c
  where c.restaurant_id = p_restaurant_id;
$$;

revoke all on function public.server_get_razorpay_credentials(uuid) from public, anon, authenticated;
grant execute on function public.server_get_razorpay_credentials(uuid) to service_role;

-- 1. Owner RPC to configure individual restaurant Razorpay account securely
create or replace function public.save_restaurant_razorpay_config(
  p_restaurant_id uuid,
  p_key_id text,
  p_key_secret text default null,
  p_webhook_secret text default null,
  p_mode text default 'test',
  p_account_label text default '',
  p_accept_pay_at_counter boolean default true,
  p_accepting_orders boolean default true
)
returns public.restaurants
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_key_id text;
  v_mode text;
  v_existing_secret text;
  v_existing_webhook text;
  v_final_secret text;
  v_final_webhook text;
  v_onboarding_status text;
  v_restaurant public.restaurants;
begin
  v_uid := (select auth.uid());
  if v_uid is null or (not private.is_restaurant_owner(p_restaurant_id) and not private.is_super_admin()) then
    raise exception 'Only the restaurant owner can configure Razorpay settings'
      using errcode = '42501';
  end if;

  v_key_id := trim(coalesce(p_key_id, ''));
  v_mode := case when p_mode in ('test', 'live') then p_mode else 'test' end;

  if v_key_id <> '' and v_key_id !~ '^rzp_(test|live)_[A-Za-z0-9]+$' then
    raise exception 'Invalid Razorpay Key ID format (expected rzp_test_... or rzp_live_...)'
      using errcode = '22023';
  end if;

  select key_secret, webhook_secret
    into v_existing_secret, v_existing_webhook
  from private.restaurant_razorpay_credentials
  where restaurant_id = p_restaurant_id;

  v_final_secret := coalesce(nullif(trim(coalesce(p_key_secret, '')), ''), v_existing_secret, '');
  v_final_webhook := coalesce(nullif(trim(coalesce(p_webhook_secret, '')), ''), v_existing_webhook, '');

  if v_key_id <> '' and v_final_secret = '' then
    raise exception 'Razorpay Key Secret is required when connecting a Razorpay Key ID'
      using errcode = '22023';
  end if;

  if v_key_id <> '' and v_final_secret <> '' then
    insert into private.restaurant_razorpay_credentials (
      restaurant_id, key_id, key_secret, webhook_secret, mode, updated_by
    )
    values (
      p_restaurant_id, v_key_id, v_final_secret, v_final_webhook, v_mode, v_uid
    )
    on conflict (restaurant_id) do update
      set key_id = excluded.key_id,
          key_secret = excluded.key_secret,
          webhook_secret = excluded.webhook_secret,
          mode = excluded.mode,
          updated_by = excluded.updated_by;

    v_onboarding_status := 'connected';
  else
    delete from private.restaurant_razorpay_credentials where restaurant_id = p_restaurant_id;
    v_onboarding_status := 'not_started';
    v_key_id := '';
  end if;

  update public.restaurants
  set
    razorpay_key_id = v_key_id,
    razorpay_mode = v_mode,
    razorpay_account_label = trim(coalesce(p_account_label, '')),
    razorpay_onboarding_status = v_onboarding_status,
    accept_pay_at_counter = coalesce(p_accept_pay_at_counter, true),
    accepting_orders = coalesce(p_accepting_orders, true)
  where id = p_restaurant_id
  returning * into v_restaurant;

  perform private.write_audit_log(
    v_uid,
    p_restaurant_id,
    'razorpay.config_updated',
    'restaurant',
    p_restaurant_id::text,
    jsonb_build_object(
      'onboarding_status', v_onboarding_status,
      'mode', v_mode,
      'has_key_id', v_key_id <> '',
      'accept_pay_at_counter', v_restaurant.accept_pay_at_counter,
      'accepting_orders', v_restaurant.accepting_orders
    )
  );

  return v_restaurant;
end;
$$;

revoke all on function public.save_restaurant_razorpay_config(uuid, text, text, text, text, text, boolean, boolean) from public, anon;
grant execute on function public.save_restaurant_razorpay_config(uuid, text, text, text, text, text, boolean, boolean) to authenticated;

-- 2. Refresh get_public_storefront to include Phase 2 public-safe ordering & Razorpay publishable flags
drop function if exists public.get_public_storefront(text, text);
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
  primary_domain text,
  accepting_orders boolean,
  accept_pay_at_counter boolean,
  razorpay_enabled boolean,
  razorpay_key_id text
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
    ) as primary_domain,
    r.accepting_orders,
    r.accept_pay_at_counter,
    (r.razorpay_onboarding_status = 'connected' and r.razorpay_key_id <> '') as razorpay_enabled,
    case when r.razorpay_onboarding_status = 'connected' then r.razorpay_key_id else '' end as razorpay_key_id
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

-- 3. Public menu loader RPC for active restaurant storefronts
create or replace function public.get_public_menu(
  p_restaurant_id uuid
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'categories', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', c.id,
          'name_en', c.name_en,
          'name_ta', c.name_ta,
          'sort_order', c.sort_order
        )
        order by c.sort_order asc, c.created_at asc
      )
      from public.menu_categories c
      join public.restaurants r on r.id = c.restaurant_id
      where c.restaurant_id = p_restaurant_id
        and c.is_active = true
        and r.status = 'active'
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', i.id,
          'category_id', i.category_id,
          'name_en', i.name_en,
          'name_ta', i.name_ta,
          'description_en', i.description_en,
          'description_ta', i.description_ta,
          'price_paise', i.price_paise,
          'is_veg', i.is_veg,
          'is_available', i.is_available,
          'image_url', i.image_url,
          'sort_order', i.sort_order
        )
        order by i.sort_order asc, i.created_at asc
      )
      from public.menu_items i
      join public.restaurants r on r.id = i.restaurant_id
      where i.restaurant_id = p_restaurant_id
        and i.is_available = true
        and r.status = 'active'
    ), '[]'::jsonb)
  );
$$;

revoke all on function public.get_public_menu(uuid) from public;
grant execute on function public.get_public_menu(uuid) to anon, authenticated;

-- 4. Server-validated customer order creation RPC (computes all totals strictly from DB prices)
create or replace function public.create_customer_order(
  p_restaurant_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_order_type text,
  p_table_or_address text default '',
  p_notes text default '',
  p_payment_method text default 'pay_at_counter',
  p_items jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_restaurant public.restaurants;
  v_item jsonb;
  v_menu_item public.menu_items;
  v_qty integer;
  v_subtotal integer := 0;
  v_tax integer := 0;
  v_total integer := 0;
  v_order public.orders;
  v_order_number text;
  v_initial_status text;
  v_payment_status text;
begin
  select * into v_restaurant
  from public.restaurants
  where id = p_restaurant_id
    and status = 'active'
    and accepting_orders = true;

  if not found then
    raise exception 'Restaurant is not currently accepting orders'
      using errcode = 'P0002';
  end if;

  if p_order_type not in ('dine_in', 'pickup', 'delivery') then
    raise exception 'Invalid order type' using errcode = '22023';
  end if;

  if p_payment_method not in ('razorpay', 'pay_at_counter') then
    raise exception 'Invalid payment method' using errcode = '22023';
  end if;

  if p_payment_method = 'pay_at_counter' and not v_restaurant.accept_pay_at_counter then
    raise exception 'Pay at counter is disabled for this restaurant' using errcode = '42501';
  end if;

  if p_payment_method = 'razorpay' and (v_restaurant.razorpay_onboarding_status <> 'connected' or v_restaurant.razorpay_key_id = '') then
    raise exception 'Razorpay online checkout is not connected for this restaurant yet' using errcode = '42501';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item' using errcode = '22023';
  end if;

  v_order_number := 'ORD-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));
  v_initial_status := case when p_payment_method = 'razorpay' then 'pending_payment' else 'placed' end;
  v_payment_status := case when p_payment_method = 'razorpay' then 'pending' else 'unpaid' end;

  insert into public.orders (
    restaurant_id,
    order_number,
    customer_name,
    customer_phone,
    order_type,
    table_or_address,
    notes,
    subtotal_paise,
    tax_paise,
    total_paise,
    payment_method,
    payment_status,
    status
  )
  values (
    p_restaurant_id,
    v_order_number,
    trim(p_customer_name),
    trim(p_customer_phone),
    p_order_type,
    trim(coalesce(p_table_or_address, '')),
    trim(coalesce(p_notes, '')),
    0,
    0,
    0,
    p_payment_method,
    v_payment_status,
    v_initial_status
  )
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item ->> 'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 99 then
      raise exception 'Item quantity must be between 1 and 99' using errcode = '22023';
    end if;

    -- Strictly require menu_item to belong to p_restaurant_id and be available
    select * into v_menu_item
    from public.menu_items
    where id = (v_item ->> 'menu_item_id')::uuid
      and restaurant_id = p_restaurant_id
      and is_available = true;

    if not found then
      raise exception 'One or more selected menu items are unavailable for this restaurant'
        using errcode = '22023';
    end if;

    insert into public.order_items (
      order_id,
      restaurant_id,
      menu_item_id,
      item_name_en,
      item_name_ta,
      unit_price_paise,
      quantity,
      line_total_paise
    )
    values (
      v_order.id,
      p_restaurant_id,
      v_menu_item.id,
      v_menu_item.name_en,
      v_menu_item.name_ta,
      v_menu_item.price_paise,
      v_qty,
      v_menu_item.price_paise * v_qty
    );

    v_subtotal := v_subtotal + (v_menu_item.price_paise * v_qty);
  end loop;

  -- 5% GST calculation in integer paise
  v_tax := round(v_subtotal * 0.05)::integer;
  v_total := v_subtotal + v_tax;

  update public.orders
  set
    subtotal_paise = v_subtotal,
    tax_paise = v_tax,
    total_paise = v_total
  where id = v_order.id
  returning * into v_order;

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'tracking_token', v_order.tracking_token,
    'subtotal_paise', v_order.subtotal_paise,
    'tax_paise', v_order.tax_paise,
    'total_paise', v_order.total_paise,
    'status', v_order.status,
    'payment_method', v_order.payment_method,
    'payment_status', v_order.payment_status
  );
end;
$$;

revoke all on function public.create_customer_order(uuid, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.create_customer_order(uuid, text, text, text, text, text, text, jsonb) to anon, authenticated;

-- 5. Public order status lookup RPC (requires matching order_id + secret tracking_token)
create or replace function public.get_public_order_status(
  p_order_id uuid,
  p_tracking_token text
)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id,
    'restaurant_id', o.restaurant_id,
    'order_number', o.order_number,
    'customer_name', o.customer_name,
    'order_type', o.order_type,
    'subtotal_paise', o.subtotal_paise,
    'tax_paise', o.tax_paise,
    'total_paise', o.total_paise,
    'payment_method', o.payment_method,
    'payment_status', o.payment_status,
    'status', o.status,
    'created_at', o.created_at,
    'items', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'id', oi.id,
          'item_name_en', oi.item_name_en,
          'item_name_ta', oi.item_name_ta,
          'unit_price_paise', oi.unit_price_paise,
          'quantity', oi.quantity,
          'line_total_paise', oi.line_total_paise
        )
      )
      from public.order_items oi
      where oi.order_id = o.id
    ), '[]'::jsonb)
  )
  from public.orders o
  where o.id = p_order_id
    and o.tracking_token = p_tracking_token;
$$;

revoke all on function public.get_public_order_status(uuid, text) from public;
grant execute on function public.get_public_order_status(uuid, text) to anon, authenticated;

-- 6. Owner/Manager order fulfillment status update RPC (with audit log)
create or replace function public.update_order_status(
  p_order_id uuid,
  p_status text
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_before public.orders;
  v_after public.orders;
begin
  v_uid := (select auth.uid());
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_status not in ('placed', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled') then
    raise exception 'Invalid order status transition' using errcode = '22023';
  end if;

  select * into v_before from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  if not private.can_manage_restaurant(v_before.restaurant_id) and not private.is_super_admin() then
    raise exception 'Unauthorized to manage orders for this restaurant' using errcode = '42501';
  end if;

  update public.orders
  set status = p_status
  where id = p_order_id
  returning * into v_after;

  perform private.write_audit_log(
    v_uid,
    v_after.restaurant_id,
    'order.status_updated',
    'order',
    v_after.id::text,
    jsonb_build_object(
      'order_number', v_after.order_number,
      'from_status', v_before.status,
      'to_status', v_after.status
    )
  );

  return v_after;
end;
$$;

revoke all on function public.update_order_status(uuid, text) from public, anon;
grant execute on function public.update_order_status(uuid, text) to authenticated;
