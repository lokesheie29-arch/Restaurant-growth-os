import { createClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import type { Database } from '@/types/database';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are required.');
}

const anonClient = createClient<Database>(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    storageKey: 'rgos-anon-boundary-test',
  },
});

describe('Live Supabase Anon / PostgREST Boundary Security (Phase 1 & 2)', () => {
  it('prevents unauthenticated reads on protected multi-tenant and order tables', async () => {
    const tables = [
      'profiles',
      'restaurants',
      'restaurant_memberships',
      'restaurant_domains',
      'audit_logs',
      'menu_categories',
      'menu_items',
      'orders',
      'order_items',
    ] as const;

    for (const table of tables) {
      const { data, error } = await anonClient.from(table).select('*').limit(5);
      expect(error).toBeNull();
      expect(data ?? []).toHaveLength(0);
    }
  });

  it('blocks anonymous execution of onboarding, domain, Razorpay, order-status, and admin RPCs', async () => {
    const { error: regErr } = await anonClient.rpc('register_restaurant', {
      p_name: 'Anon Hack Restaurant',
      p_slug: 'anon-hack-restaurant',
    });
    expect(regErr).toBeTruthy();

    const { error: domErr } = await anonClient.rpc('submit_restaurant_domain', {
      p_restaurant_id: '00000000-0000-0000-0000-000000000000',
      p_domain: 'anon-hack.example.com',
    });
    expect(domErr).toBeTruthy();

    const { error: adminGovErr } = await anonClient.rpc('admin_update_restaurant_governance', {
      p_restaurant_id: '00000000-0000-0000-0000-000000000000',
      p_subscription_tier: 'enterprise',
    });
    expect(adminGovErr).toBeTruthy();

    const { error: adminDomErr } = await anonClient.rpc('admin_verify_domain', {
      p_domain_id: '00000000-0000-0000-0000-000000000000',
      p_verification_status: 'verified',
    });
    expect(adminDomErr).toBeTruthy();

    const { error: rzpSaveErr } = await anonClient.rpc('save_restaurant_razorpay_config', {
      p_restaurant_id: '00000000-0000-0000-0000-000000000000',
      p_key_id: 'rzp_test_hack123',
      p_key_secret: 'secret',
    });
    expect(rzpSaveErr).toBeTruthy();

    const { error: rzpCredsErr } = await anonClient.rpc('server_get_razorpay_credentials', {
      p_restaurant_id: '00000000-0000-0000-0000-000000000000',
    });
    expect(rzpCredsErr).toBeTruthy();

    const { error: orderUpdErr } = await anonClient.rpc('update_order_status', {
      p_order_id: '00000000-0000-0000-0000-000000000000',
      p_status: 'confirmed',
    });
    expect(orderUpdErr).toBeTruthy();
  });

  it('rejects fabricated customer orders and protects order status lookup by tracking token', async () => {
    const { error: fakeOrderErr } = await anonClient.rpc('create_customer_order', {
      p_restaurant_id: '00000000-0000-0000-0000-000000000000',
      p_customer_name: 'Test Customer',
      p_customer_phone: '+919876543210',
      p_order_type: 'pickup',
      p_items: [{ menu_item_id: '00000000-0000-0000-0000-000000000000', quantity: 1 }],
    });
    expect(fakeOrderErr).toBeTruthy();

    const { data: orderLookup, error: lookupErr } = await anonClient.rpc(
      'get_public_order_status',
      {
        p_order_id: '00000000-0000-0000-0000-000000000000',
        p_tracking_token: 'invalid-token',
      }
    );
    expect(lookupErr).toBeNull();
    expect(orderLookup).toBeNull();
  });

  it('allows public storefront lookup RPC safely without exposing tenant data', async () => {
    const { data, error } = await anonClient.rpc('get_public_storefront', {
      p_slug: 'non-existent-restaurant-slug-99999',
    });
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});
