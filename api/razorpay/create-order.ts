import { createClient } from '@supabase/supabase-js';
import type { Database, PublicOrderCreated } from '../../src/types/database';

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
        error:
          'Razorpay server checkout requires SUPABASE_SERVICE_ROLE_KEY configured on Vercel.',
      },
      501
    );
  }

  let body: {
    restaurantId?: string;
    customerName?: string;
    customerPhone?: string;
    orderType?: string;
    tableOrAddress?: string;
    notes?: string;
    items?: { menu_item_id: string; quantity: number }[];
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  if (
    !body.restaurantId ||
    !body.customerName ||
    !body.customerPhone ||
    !body.orderType ||
    !Array.isArray(body.items) ||
    body.items.length === 0
  ) {
    return jsonResponse({ error: 'Missing required order fields' }, 400);
  }

  const adminClient = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Fetch this restaurant's own Razorpay credentials (server-side only)
  const { data: credsRows, error: credsErr } = await adminClient.rpc(
    'server_get_razorpay_credentials',
    { p_restaurant_id: body.restaurantId }
  );

  if (credsErr || !credsRows || credsRows.length === 0) {
    return jsonResponse(
      { error: 'Razorpay credentials are not connected for this restaurant.' },
      400
    );
  }
  const creds = credsRows[0];

  // 2. Create server-validated customer order (computes totals from menu_items.price_paise)
  const { data: orderData, error: orderErr } = await adminClient.rpc('create_customer_order', {
    p_restaurant_id: body.restaurantId,
    p_customer_name: body.customerName,
    p_customer_phone: body.customerPhone,
    p_order_type: body.orderType,
    p_table_or_address: body.tableOrAddress || '',
    p_notes: body.notes || '',
    p_payment_method: 'razorpay',
    p_items: body.items,
  });

  if (orderErr || !orderData) {
    return jsonResponse({ error: orderErr?.message || 'Could not create order' }, 400);
  }

  const created = orderData as unknown as PublicOrderCreated;

  // 3. Create Razorpay Order using the restaurant's own Key ID & Secret
  const authToken = Buffer.from(`${creds.key_id}:${creds.key_secret}`).toString('base64');
  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${authToken}`,
    },
    body: JSON.stringify({
      amount: created.total_paise,
      currency: 'INR',
      receipt: created.order_number,
      notes: {
        order_id: created.order_id,
        restaurant_id: body.restaurantId,
      },
    }),
  });

  if (!rzpRes.ok) {
    const rzpErr = await rzpRes.text();
    await adminClient
      .from('orders')
      .update({ payment_status: 'failed', status: 'cancelled' })
      .eq('id', created.order_id);
    return jsonResponse({ error: `Razorpay order creation failed: ${rzpErr}` }, 502);
  }

  const rzpOrder = (await rzpRes.json()) as { id: string };

  await adminClient
    .from('orders')
    .update({ razorpay_order_id: rzpOrder.id })
    .eq('id', created.order_id);

  return jsonResponse({
    orderId: created.order_id,
    orderNumber: created.order_number,
    trackingToken: created.tracking_token,
    razorpayOrderId: rzpOrder.id,
    razorpayKeyId: creds.key_id,
    amountPaise: created.total_paise,
    currency: 'INR',
  });
}
