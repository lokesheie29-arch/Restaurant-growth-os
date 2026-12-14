import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../src/types/database';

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
      { error: 'SUPABASE_SERVICE_ROLE_KEY is required for payment verification.' },
      501
    );
  }

  let body: {
    orderId?: string;
    trackingToken?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  if (
    !body.orderId ||
    !body.trackingToken ||
    !body.razorpayOrderId ||
    !body.razorpayPaymentId ||
    !body.razorpaySignature
  ) {
    return jsonResponse({ error: 'Missing required Razorpay verification fields' }, 400);
  }

  const adminClient = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: orderRow, error: orderErr } = await adminClient
    .from('orders')
    .select('*')
    .eq('id', body.orderId)
    .eq('tracking_token', body.trackingToken)
    .eq('razorpay_order_id', body.razorpayOrderId)
    .maybeSingle();

  if (orderErr || !orderRow) {
    return jsonResponse({ error: 'Matching order not found' }, 404);
  }

  const { data: credsRows } = await adminClient.rpc('server_get_razorpay_credentials', {
    p_restaurant_id: orderRow.restaurant_id,
  });
  if (!credsRows || credsRows.length === 0) {
    return jsonResponse({ error: 'Razorpay credentials missing for restaurant' }, 400);
  }
  const keySecret = credsRows[0].key_secret;

  const expectedSig = crypto
    .createHmac('sha256', keySecret)
    .update(`${body.razorpayOrderId}|${body.razorpayPaymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const actualBuf = Buffer.from(body.razorpaySignature, 'utf8');
  const valid =
    expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  if (!valid) {
    await adminClient
      .from('orders')
      .update({ payment_status: 'failed' })
      .eq('id', orderRow.id);
    return jsonResponse({ error: 'Invalid Razorpay signature' }, 400);
  }

  await adminClient
    .from('orders')
    .update({
      payment_status: 'paid',
      status: orderRow.status === 'pending_payment' ? 'placed' : orderRow.status,
      razorpay_payment_id: body.razorpayPaymentId,
    })
    .eq('id', orderRow.id);

  await adminClient.from('audit_logs').insert({
    actor_id: null,
    restaurant_id: orderRow.restaurant_id,
    action: 'order.payment_verified',
    target_type: 'order',
    target_id: orderRow.id,
    metadata: {
      order_number: orderRow.order_number,
      razorpay_order_id: body.razorpayOrderId,
      razorpay_payment_id: body.razorpayPaymentId,
    },
  });

  return jsonResponse({ verified: true, orderId: orderRow.id });
}
