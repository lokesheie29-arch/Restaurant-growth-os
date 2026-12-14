-- Migration 0005: Phase 2 Menu Categories, Menu Items, Customer Orders, and Order Items
-- Restaurant Growth OS - Phase 2

-- Extend restaurants with public-safe payment & ordering readiness metadata
alter table public.restaurants
  add column if not exists razorpay_key_id text not null default '',
  add column if not exists razorpay_mode text not null default 'test'
    check (razorpay_mode in ('test', 'live')),
  add column if not exists accept_pay_at_counter boolean not null default true,
  add column if not exists accepting_orders boolean not null default true;

-- Update restaurant protection trigger so owners cannot forge razorpay_onboarding_status directly via table UPDATE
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
     or new.razorpay_onboarding_status is distinct from old.razorpay_onboarding_status
     or new.razorpay_key_id is distinct from old.razorpay_key_id
     or new.razorpay_mode is distinct from old.razorpay_mode then
    raise exception 'Unauthorized modification of protected tenant status, subscription, or payment verification fields'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Menu Categories (per restaurant, bilingual EN/TA)
create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name_en text not null check (char_length(trim(name_en)) between 1 and 80),
  name_ta text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists menu_categories_restaurant_idx
  on public.menu_categories (restaurant_id, sort_order);

alter table public.menu_categories enable row level security;

drop trigger if exists trg_menu_categories_updated_at on public.menu_categories;
create trigger trg_menu_categories_updated_at
  before update on public.menu_categories
  for each row
  execute function public.set_updated_at();

-- Menu Items (prices strictly stored as integer paise >= 0)
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid references public.menu_categories(id) on delete set null,
  name_en text not null check (char_length(trim(name_en)) between 1 and 120),
  name_ta text not null default '',
  description_en text not null default '',
  description_ta text not null default '',
  price_paise integer not null check (price_paise >= 0 and price_paise <= 100000000),
  is_veg boolean not null default true,
  is_available boolean not null default true,
  image_url text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists menu_items_restaurant_idx
  on public.menu_items (restaurant_id, sort_order);
create index if not exists menu_items_category_idx
  on public.menu_items (category_id);

alter table public.menu_items enable row level security;

drop trigger if exists trg_menu_items_updated_at on public.menu_items;
create trigger trg_menu_items_updated_at
  before update on public.menu_items
  for each row
  execute function public.set_updated_at();

-- Helper: validate owner/manager membership for menu/order management
create or replace function private.can_manage_restaurant(p_restaurant_id uuid)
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
      and role in ('owner', 'manager')
      and status = 'active'
  );
$$;

revoke all on function private.can_manage_restaurant(uuid) from public, anon;
grant execute on function private.can_manage_restaurant(uuid) to authenticated, service_role;

-- RLS policies for menu_categories
drop policy if exists "menu_categories_select_member" on public.menu_categories;
create policy "menu_categories_select_member"
  on public.menu_categories
  for select
  to authenticated
  using (
    (select private.is_restaurant_member(restaurant_id))
    or (select private.is_super_admin())
  );

drop policy if exists "menu_categories_insert_manager" on public.menu_categories;
create policy "menu_categories_insert_manager"
  on public.menu_categories
  for insert
  to authenticated
  with check ((select private.can_manage_restaurant(restaurant_id)));

drop policy if exists "menu_categories_update_manager" on public.menu_categories;
create policy "menu_categories_update_manager"
  on public.menu_categories
  for update
  to authenticated
  using ((select private.can_manage_restaurant(restaurant_id)))
  with check ((select private.can_manage_restaurant(restaurant_id)));

drop policy if exists "menu_categories_delete_manager" on public.menu_categories;
create policy "menu_categories_delete_manager"
  on public.menu_categories
  for delete
  to authenticated
  using ((select private.can_manage_restaurant(restaurant_id)));

-- RLS policies for menu_items
drop policy if exists "menu_items_select_member" on public.menu_items;
create policy "menu_items_select_member"
  on public.menu_items
  for select
  to authenticated
  using (
    (select private.is_restaurant_member(restaurant_id))
    or (select private.is_super_admin())
  );

drop policy if exists "menu_items_insert_manager" on public.menu_items;
create policy "menu_items_insert_manager"
  on public.menu_items
  for insert
  to authenticated
  with check (
    (select private.can_manage_restaurant(restaurant_id))
    and (
      category_id is null
      or exists (
        select 1 from public.menu_categories c
        where c.id = category_id and c.restaurant_id = menu_items.restaurant_id
      )
    )
  );

drop policy if exists "menu_items_update_manager" on public.menu_items;
create policy "menu_items_update_manager"
  on public.menu_items
  for update
  to authenticated
  using ((select private.can_manage_restaurant(restaurant_id)))
  with check (
    (select private.can_manage_restaurant(restaurant_id))
    and (
      category_id is null
      or exists (
        select 1 from public.menu_categories c
        where c.id = category_id and c.restaurant_id = menu_items.restaurant_id
      )
    )
  );

drop policy if exists "menu_items_delete_manager" on public.menu_items;
create policy "menu_items_delete_manager"
  on public.menu_items
  for delete
  to authenticated
  using ((select private.can_manage_restaurant(restaurant_id)));

-- Customer Orders (protected by RLS; public order creation & status lookup use secure RPCs)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_number text not null,
  tracking_token text not null default replace(gen_random_uuid()::text, '-', ''),
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 100),
  customer_phone text not null check (char_length(trim(customer_phone)) between 6 and 25),
  order_type text not null check (order_type in ('dine_in', 'pickup', 'delivery')),
  table_or_address text not null default '',
  notes text not null default '',
  subtotal_paise integer not null check (subtotal_paise >= 0),
  tax_paise integer not null default 0 check (tax_paise >= 0),
  total_paise integer not null check (total_paise >= 0),
  currency text not null default 'INR' check (currency = 'INR'),
  payment_method text not null check (payment_method in ('razorpay', 'pay_at_counter')),
  payment_status text not null default 'unpaid' check (
    payment_status in ('unpaid', 'pending', 'paid', 'failed', 'refunded')
  ),
  status text not null default 'placed' check (
    status in ('pending_payment', 'placed', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')
  ),
  razorpay_order_id text,
  razorpay_payment_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_restaurant_order_number_unique unique (restaurant_id, order_number)
);

create index if not exists orders_restaurant_created_idx
  on public.orders (restaurant_id, created_at desc);
create index if not exists orders_restaurant_status_idx
  on public.orders (restaurant_id, status);
create index if not exists orders_razorpay_order_id_idx
  on public.orders (razorpay_order_id)
  where razorpay_order_id is not null;

alter table public.orders enable row level security;

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row
  execute function public.set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name_en text not null,
  item_name_ta text not null default '',
  unit_price_paise integer not null check (unit_price_paise >= 0),
  quantity integer not null check (quantity between 1 and 99),
  line_total_paise integer not null check (line_total_paise >= 0),
  created_at timestamptz not null default now()
);

create index if not exists order_items_order_id_idx on public.order_items (order_id);
create index if not exists order_items_restaurant_id_idx on public.order_items (restaurant_id);
create index if not exists order_items_menu_item_id_idx on public.order_items (menu_item_id);

alter table public.order_items enable row level security;

-- RLS policies for orders & order_items:
-- Only restaurant members & Super Admin can SELECT; direct client INSERT/UPDATE/DELETE disabled
-- (order creation uses create_customer_order RPC; status updates use update_order_status RPC)
drop policy if exists "orders_select_member" on public.orders;
create policy "orders_select_member"
  on public.orders
  for select
  to authenticated
  using (
    (select private.is_restaurant_member(restaurant_id))
    or (select private.is_super_admin())
  );

drop policy if exists "order_items_select_member" on public.order_items;
create policy "order_items_select_member"
  on public.order_items
  for select
  to authenticated
  using (
    (select private.is_restaurant_member(restaurant_id))
    or (select private.is_super_admin())
  );
