import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { DashboardShell } from '@/layouts/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';
import { formatInr } from '@/lib/validation';
import type { Order, OrderItem } from '@/types/database';

type OrderWithItems = Order & { items: OrderItem[] };

const ORDER_STATUSES = [
  'placed',
  'confirmed',
  'preparing',
  'ready',
  'completed',
  'cancelled',
] as const;

export function OrdersPage() {
  const { activeRestaurant } = useAuth();
  const { t } = useLanguage();
  const [orders, setOrders] = useState<OrderWithItems[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!activeRestaurant) {
      setOrders([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [{ data: orderRows, error: ordErr }, { data: itemRows, error: itemErr }] =
        await Promise.all([
          supabase
            .from('orders')
            .select('*')
            .eq('restaurant_id', activeRestaurant.id)
            .order('created_at', { ascending: false })
            .limit(100),
          supabase
            .from('order_items')
            .select('*')
            .eq('restaurant_id', activeRestaurant.id),
        ]);

      if (ordErr) setError(ordErr.message);
      if (itemErr) setError(itemErr.message);

      const byOrder = new Map<string, OrderItem[]>();
      (itemRows ?? []).forEach((it) => {
        const list = byOrder.get(it.order_id) ?? [];
        list.push(it);
        byOrder.set(it.order_id, list);
      });

      setOrders(
        (orderRows ?? []).map((o) => ({
          ...o,
          items: byOrder.get(o.id) ?? [],
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [activeRestaurant]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleStatusChange = async (orderId: string, nextStatus: string) => {
    setBusyId(orderId);
    setError(null);
    try {
      const { error: rpcErr } = await supabase.rpc('update_order_status', {
        p_order_id: orderId,
        p_status: nextStatus,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      await loadOrders();
    } finally {
      setBusyId(null);
    }
  };

  const filtered =
    statusFilter === 'all' ? orders : orders.filter((o) => o.status === statusFilter);

  return (
    <DashboardShell mode="owner">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">{t.orders.title}</h2>
            <p className="mt-1 text-xs text-slate-500">{t.orders.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium"
            >
              <option value="all">{t.orders.allStatuses}</option>
              <option value="pending_payment">pending_payment</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadOrders()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.common.refresh}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">{t.orders.orderNumber}</th>
                <th className="px-4 py-3 font-semibold">{t.orders.customer}</th>
                <th className="px-4 py-3 font-semibold">{t.orders.type}</th>
                <th className="px-4 py-3 font-semibold">{t.orders.items}</th>
                <th className="px-4 py-3 font-semibold">{t.orders.total}</th>
                <th className="px-4 py-3 font-semibold">{t.orders.payment}</th>
                <th className="px-4 py-3 font-semibold">{t.common.status}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                    {t.common.loading}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                filtered.map((ord) => (
                  <tr key={ord.id} className="align-top hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono font-bold text-slate-900">{ord.order_number}</p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(ord.created_at).toLocaleString()}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{ord.customer_name}</p>
                      <p className="text-[11px] text-slate-500">{ord.customer_phone}</p>
                      {ord.table_or_address && (
                        <p className="text-[11px] text-slate-600">{ord.table_or_address}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-700">
                      {ord.order_type.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3">
                      <ul className="space-y-0.5 text-[11px] text-slate-700">
                        {ord.items.map((it) => (
                          <li key={it.id}>
                            {it.quantity}× {it.item_name_en} ({formatInr(it.line_total_paise)})
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {formatInr(ord.total_paise)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        <StatusBadge value={ord.payment_status} />
                        <p className="text-[11px] text-slate-500">
                          {ord.payment_method.replace(/_/g, ' ')}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge value={ord.status} />
                        <select
                          aria-label={`Order status for ${ord.order_number}`}
                          disabled={busyId === ord.id}
                          value={ord.status}
                          onChange={(e) => void handleStatusChange(ord.id, e.target.value)}
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                        >
                          {ord.status === 'pending_payment' && (
                            <option value="pending_payment">pending_payment</option>
                          )}
                          {ORDER_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardShell>
  );
}
