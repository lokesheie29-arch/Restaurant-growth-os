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
    return jsonResponse({ error: 'SUPABASE_SERVICE_ROLE_KEY not configured' }, 501);
  }

  const signature = request.headers.get('x-razorpay-signature');
  if (!signature) {
    return jsonResponse({ error: 'Missing x-razorpay-signature header' }, 400);
  }

  const rawBody = await request.text();
  let event: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
        };
      };
    };
  };

  try {
    event = JSON.parse(rawBody) as typeof event;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400);
  }

  const razorpayOrderId = event.payload?.payment?.entity?.order_id;
  const razorpayPaymentId = event.payload?.payment?.entity?.id;
  if (!razorpayOrderId) {
    return jsonResponse({ received: true });
  }

  const adminClient = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: orderRow } = await adminClient
    .from('orders')
    .select('*')
    .eq('razorpay_order_id', razorpayOrderId)
    .maybeSingle();

  if (!orderRow) {
    return jsonResponse({ error: 'Order not found' }, 404);
  }

  const { data: credsRows } = await adminClient.rpc('server_get_razorpay_credentials', {
    p_restaurant_id: orderRow.restaurant_id,
  });
  const webhookSecret = credsRows?.[0]?.webhook_secret;
  if (!webhookSecret) {
    return jsonResponse({ error: 'Webhook secret not configured for restaurant' }, 400);
  }

  const expectedSig = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const actualBuf = Buffer.from(signature, 'utf8');
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return jsonResponse({ error: 'Invalid webhook signature' }, 401);
  }

  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    await adminClient
      .from('orders')
      .update({
        payment_status: 'paid',
        status: orderRow.status === 'pending_payment' ? 'placed' : orderRow.status,
        razorpay_payment_id: razorpayPaymentId ?? orderRow.razorpay_payment_id,
      })
      .eq('id', orderRow.id);
  } else if (event.event === 'payment.failed') {
    await adminClient
      .from('orders')
      .update({ payment_status: 'failed' })
      .eq('id', orderRow.id);
  }

  return jsonResponse({ received: true });
}
