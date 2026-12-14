import { resolveCname, resolveTxt } from 'node:dns/promises';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/types/database';

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function POST(request: Request): Promise<Response> {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(
      {
        error: 'Server-side DNS verifier is not configured with SUPABASE_SERVICE_ROLE_KEY.',
      },
      501
    );
  }

  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Missing bearer token' }, 401);
  }
  const token = authHeader.slice('Bearer '.length).trim();

  let domainId = '';
  try {
    const body = (await request.json()) as { domainId?: unknown };
    if (typeof body.domainId === 'string') {
      domainId = body.domainId;
    }
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  if (!domainId) {
    return jsonResponse({ error: 'domainId is required' }, 400);
  }

  const adminClient = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await adminClient.auth.getUser(token);
  if (userError || !userData.user) {
    return jsonResponse({ error: 'Invalid or expired session' }, 401);
  }
  const userId = userData.user.id;

  const { data: domainRow, error: domainError } = await adminClient
    .from('restaurant_domains')
    .select('*')
    .eq('id', domainId)
    .maybeSingle();

  if (domainError || !domainRow) {
    return jsonResponse({ error: 'Domain record not found' }, 404);
  }

  // Authorize caller: must be Super Admin OR active owner of domainRow.restaurant_id
  const [{ data: profile }, { data: membership }] = await Promise.all([
    adminClient.from('profiles').select('is_super_admin').eq('id', userId).maybeSingle(),
    adminClient
      .from('restaurant_memberships')
      .select('id')
      .eq('restaurant_id', domainRow.restaurant_id)
      .eq('user_id', userId)
      .eq('role', 'owner')
      .eq('status', 'active')
      .maybeSingle(),
  ]);

  if (!profile?.is_super_admin && !membership) {
    return jsonResponse({ error: 'Forbidden' }, 403);
  }

  let verified = false;
  let failureReason: string | null = null;

  try {
    if (domainRow.verification_method === 'cname') {
      const cnames = await resolveCname(domainRow.domain);
      const expected = domainRow.expected_cname.toLowerCase();
      verified = cnames.some((c) => c.toLowerCase().replace(/\.$/, '') === expected);
      if (!verified) {
        failureReason = `CNAME record did not resolve to ${domainRow.expected_cname}.`;
      }
    } else {
      const txtRecords = await resolveTxt(domainRow.domain);
      const flattened = txtRecords.map((parts) => parts.join(''));
      verified = flattened.some((val) => val.includes(domainRow.verification_token));
      if (!verified) {
        failureReason = `TXT record "${domainRow.verification_token}" not found on ${domainRow.domain}.`;
      }
    }
  } catch (err) {
    failureReason =
      err instanceof Error ? `DNS lookup failed: ${err.message}` : 'DNS lookup failed.';
  }

  const nextStatus = verified ? 'verified' : 'failed';
  const nowIso = new Date().toISOString();

  const { error: updateError } = await adminClient
    .from('restaurant_domains')
    .update({
      verification_status: nextStatus,
      last_checked_at: nowIso,
      verified_at: verified ? nowIso : null,
      failure_reason: failureReason,
    })
    .eq('id', domainRow.id);

  if (updateError) {
    return jsonResponse({ error: updateError.message }, 500);
  }

  await adminClient.from('audit_logs').insert({
    actor_id: userId,
    restaurant_id: domainRow.restaurant_id,
    action: verified ? 'domain.verified_via_dns' : 'domain.verification_failed',
    target_type: 'restaurant_domain',
    target_id: domainRow.id,
    metadata: {
      domain: domainRow.domain,
      method: domainRow.verification_method,
      failure_reason: failureReason,
    },
  });

  return jsonResponse({
    verificationStatus: nextStatus,
    message: verified
      ? `Domain ${domainRow.domain} verified successfully.`
      : failureReason || 'DNS verification failed.',
  });
}
