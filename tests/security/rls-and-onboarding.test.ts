import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, describe, expect, it } from 'vitest';
import type { Database } from '@/types/database';

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are required for security tests.');
}

function makeClient(storageKey: string): SupabaseClient<Database> {
  return createClient<Database>(supabaseUrl!, supabaseAnonKey!, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      storageKey,
    },
  });
}

describe('Live Authenticated E2E Security, RLS, Onboarding & Constraints', () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const ownerAEmail = `rgos.owner.a.${uniqueSuffix}@example.com`;
  const ownerBEmail = `rgos.owner.b.${uniqueSuffix}@example.com`;
  const testPassword = `Str0ng!Pass#${uniqueSuffix}`;

  const slugA = `spice-house-${uniqueSuffix}`;
  const slugB = `coastal-curry-${uniqueSuffix}`;
  const domainA = `order-${uniqueSuffix}.madrasspice.example`;

  let userAId = '';
  let userBId = '';
  let restaurantAId = '';
  let restaurantBId = '';
  let domainAId = '';

  const clientA = makeClient(`test-a-${uniqueSuffix}`);
  const clientB = makeClient(`test-b-${uniqueSuffix}`);
  const anonClient = makeClient(`test-anon-${uniqueSuffix}`);
  const adminClient = serviceRoleKey
    ? createClient<Database>(supabaseUrl!, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

  afterAll(async () => {
    if (!adminClient) return;
    if (restaurantAId) await adminClient.from('restaurants').delete().eq('id', restaurantAId);
    if (restaurantBId) await adminClient.from('restaurants').delete().eq('id', restaurantBId);
    if (userAId) await adminClient.auth.admin.deleteUser(userAId);
    if (userBId) await adminClient.auth.admin.deleteUser(userBId);
  });

  it('1. Signup / user creation & automatic profile creation (is_super_admin = false)', async () => {
    if (adminClient) {
      const { data: createdA, error: createErrA } = await adminClient.auth.admin.createUser({
        email: ownerAEmail,
        password: testPassword,
        email_confirm: true,
        user_metadata: { full_name: 'Owner Alpha', preferred_language: 'ta' },
      });
      expect(createErrA).toBeNull();
      expect(createdA.user).toBeTruthy();
      userAId = createdA.user!.id;

      const { data: createdB, error: createErrB } = await adminClient.auth.admin.createUser({
        email: ownerBEmail,
        password: testPassword,
        email_confirm: true,
        user_metadata: { full_name: 'Owner Beta', preferred_language: 'en' },
      });
      expect(createErrB).toBeNull();
      expect(createdB.user).toBeTruthy();
      userBId = createdB.user!.id;

      const { error: loginErrA } = await clientA.auth.signInWithPassword({
        email: ownerAEmail,
        password: testPassword,
      });
      expect(loginErrA).toBeNull();

      const { error: loginErrB } = await clientB.auth.signInWithPassword({
        email: ownerBEmail,
        password: testPassword,
      });
      expect(loginErrB).toBeNull();
    } else {
      const { data: signUpA, error: errA } = await clientA.auth.signUp({
        email: ownerAEmail,
        password: testPassword,
        options: { data: { full_name: 'Owner Alpha', preferred_language: 'ta' } },
      });
      expect(errA).toBeNull();
      if (!signUpA.session) {
        throw new Error(
          'Supabase Confirm Email is enabled and SUPABASE_SERVICE_ROLE_KEY is not set in .env.local. Set SUPABASE_SERVICE_ROLE_KEY in .env.local (never VITE_*) or disable Confirm Email in Supabase Auth to execute live authenticated E2E security tests.'
        );
      }
      userAId = signUpA.user!.id;

      const { data: signUpB, error: errB } = await clientB.auth.signUp({
        email: ownerBEmail,
        password: testPassword,
        options: { data: { full_name: 'Owner Beta', preferred_language: 'en' } },
      });
      expect(errB).toBeNull();
      expect(signUpB.session).toBeTruthy();
      userBId = signUpB.user!.id;
    }

    const { data: profileA, error: profErrA } = await clientA
      .from('profiles')
      .select('*')
      .eq('id', userAId)
      .single();

    expect(profErrA).toBeNull();
    expect(profileA?.email).toBe(ownerAEmail);
    expect(profileA?.full_name).toBe('Owner Alpha');
    expect(profileA?.preferred_language).toBe('ta');
    expect(profileA?.is_super_admin).toBe(false);
  });

  it('2. Login with email & password and update own profile', async () => {
    expect(userAId).toBeTruthy();
    const freshClientA = makeClient(`test-fresh-a-${uniqueSuffix}`);
    const { data: loginData, error: loginError } = await freshClientA.auth.signInWithPassword({
      email: ownerAEmail,
      password: testPassword,
    });

    expect(loginError).toBeNull();
    expect(loginData.user?.id).toBe(userAId);

    const { data: updatedProfile, error: updateErr } = await freshClientA
      .from('profiles')
      .update({ full_name: 'Owner Alpha Updated', phone: '+919876543210' })
      .eq('id', userAId)
      .select('*')
      .single();

    expect(updateErr).toBeNull();
    expect(updatedProfile?.full_name).toBe('Owner Alpha Updated');
    expect(updatedProfile?.phone).toBe('+919876543210');
    expect(updatedProfile?.is_super_admin).toBe(false);
  });

  it('3. Restaurant registration via secure RPC & owner membership creation', async () => {
    expect(userAId).toBeTruthy();
    expect(userBId).toBeTruthy();

    const { data: restA, error: regErrA } = await clientA.rpc('register_restaurant', {
      p_name: 'Madras Spice House',
      p_slug: slugA,
      p_cuisine_type: 'Chettinad',
      p_city: 'Chennai',
      p_state: 'Tamil Nadu',
      p_default_language: 'ta',
    });

    expect(regErrA).toBeNull();
    expect(restA).toBeTruthy();
    expect(restA!.slug).toBe(slugA);
    expect(restA!.status).toBe('active');
    expect(restA!.subscription_tier).toBe('starter');
    expect(restA!.subscription_status).toBe('trial');
    restaurantAId = restA!.id;

    const { data: membershipsA, error: memErrA } = await clientA
      .from('restaurant_memberships')
      .select('*')
      .eq('restaurant_id', restaurantAId)
      .eq('user_id', userAId);

    expect(memErrA).toBeNull();
    expect(membershipsA).toHaveLength(1);
    expect(membershipsA![0].role).toBe('owner');
    expect(membershipsA![0].status).toBe('active');

    const { data: restB, error: regErrB } = await clientB.rpc('register_restaurant', {
      p_name: 'Coastal Curry',
      p_slug: slugB,
      p_city: 'Madurai',
      p_state: 'Tamil Nadu',
    });
    expect(regErrB).toBeNull();
    restaurantBId = restB!.id;
  });

  it('4. Rejects duplicate restaurant slug across tenants', async () => {
    expect(restaurantAId).toBeTruthy();
    const { data, error } = await clientB.rpc('register_restaurant', {
      p_name: 'Fake Duplicate Spice',
      p_slug: slugA,
    });

    expect(data).toBeNull();
    expect(error).toBeTruthy();
  });

  it('5. Rejects duplicate custom domain across tenants', async () => {
    expect(restaurantAId).toBeTruthy();
    expect(restaurantBId).toBeTruthy();

    const { data: domA, error: domErrA } = await clientA.rpc('submit_restaurant_domain', {
      p_restaurant_id: restaurantAId,
      p_domain: domainA,
      p_verification_method: 'dns_txt',
      p_is_primary: true,
    });

    expect(domErrA).toBeNull();
    expect(domA?.domain).toBe(domainA);
    expect(domA?.verification_status).toBe('pending');
    domainAId = domA!.id;

    const { data: dupDom, error: dupErr } = await clientB.rpc('submit_restaurant_domain', {
      p_restaurant_id: restaurantBId,
      p_domain: domainA,
      p_verification_method: 'dns_txt',
      p_is_primary: true,
    });

    expect(dupDom).toBeNull();
    expect(dupErr).toBeTruthy();
  });

  it('6. Blocks cross-tenant data access and unauthorized mutations', async () => {
    expect(restaurantAId).toBeTruthy();
    expect(domainAId).toBeTruthy();

    const { data: anonRestaurants } = await anonClient.from('restaurants').select('*');
    expect(anonRestaurants ?? []).toHaveLength(0);

    const { data: crossRest } = await clientB
      .from('restaurants')
      .select('*')
      .eq('id', restaurantAId);
    expect(crossRest ?? []).toHaveLength(0);

    const { data: crossDom } = await clientB
      .from('restaurant_domains')
      .select('*')
      .eq('restaurant_id', restaurantAId);
    expect(crossDom ?? []).toHaveLength(0);

    const { data: crossAudit } = await clientB
      .from('audit_logs')
      .select('*')
      .eq('restaurant_id', restaurantAId);
    expect(crossAudit ?? []).toHaveLength(0);

    const { error: crossSubmitErr } = await clientB.rpc('submit_restaurant_domain', {
      p_restaurant_id: restaurantAId,
      p_domain: `hijack-${uniqueSuffix}.example.com`,
    });
    expect(crossSubmitErr).toBeTruthy();

    const { error: crossVerifyReqErr } = await clientB.rpc('request_domain_verification', {
      p_domain_id: domainAId,
    });
    expect(crossVerifyReqErr).toBeTruthy();

    const { data: pubStore, error: pubErr } = await anonClient.rpc('get_public_storefront', {
      p_slug: slugA,
    });
    expect(pubErr).toBeNull();
    expect(pubStore).toHaveLength(1);
    expect(pubStore![0].name).toBe('Madras Spice House');
    expect((pubStore![0] as Record<string, unknown>).contact_email).toBeUndefined();
  });

  it('7. Blocks role escalation attempts (is_super_admin, memberships, admin RPCs)', async () => {
    expect(userAId).toBeTruthy();
    expect(restaurantAId).toBeTruthy();
    expect(restaurantBId).toBeTruthy();

    const { error: escalateProfileErr } = await clientA
      .from('profiles')
      .update({ is_super_admin: true })
      .eq('id', userAId);
    expect(escalateProfileErr).toBeTruthy();

    const { error: hijackMemberErr } = await clientA.from('restaurant_memberships').insert({
      restaurant_id: restaurantBId,
      user_id: userAId,
      role: 'owner',
    });
    expect(hijackMemberErr).toBeTruthy();

    const { error: adminGovErr } = await clientA.rpc('admin_update_restaurant_governance', {
      p_restaurant_id: restaurantAId,
      p_subscription_tier: 'enterprise',
    });
    expect(adminGovErr).toBeTruthy();

    const { error: adminDomErr } = await clientA.rpc('admin_verify_domain', {
      p_domain_id: domainAId,
      p_verification_status: 'verified',
    });
    expect(adminDomErr).toBeTruthy();
  });

  it('8. Blocks unauthorized subscription, tenant status, and domain verification changes', async () => {
    expect(restaurantAId).toBeTruthy();
    expect(domainAId).toBeTruthy();

    const { error: tierErr } = await clientA
      .from('restaurants')
      .update({ subscription_tier: 'enterprise', subscription_status: 'active' })
      .eq('id', restaurantAId);
    expect(tierErr).toBeTruthy();

    const { error: statusErr } = await clientA
      .from('restaurants')
      .update({ status: 'suspended' })
      .eq('id', restaurantAId);
    expect(statusErr).toBeTruthy();

    const { error: domainVerifyErr } = await clientA
      .from('restaurant_domains')
      .update({ verification_status: 'verified' })
      .eq('id', domainAId);
    expect(domainVerifyErr).toBeTruthy();

    const { data: updatedRest, error: validUpdateErr } = await clientA
      .from('restaurants')
      .update({ description: 'Authentic Chettinad cuisine in Chennai' })
      .eq('id', restaurantAId)
      .select('*')
      .single();

    expect(validUpdateErr).toBeNull();
    expect(updatedRest?.description).toBe('Authentic Chettinad cuisine in Chennai');
    expect(updatedRest?.subscription_tier).toBe('starter');
    expect(updatedRest?.subscription_status).toBe('trial');
  });
});
