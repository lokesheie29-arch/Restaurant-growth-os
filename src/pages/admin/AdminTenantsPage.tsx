import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { DashboardShell } from '@/layouts/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';
import type { Restaurant } from '@/types/database';

export function AdminTenantsPage() {
  const { t } = useLanguage();
  const [tenants, setTenants] = useState<Restaurant[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadTenants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from('restaurants')
        .select('*')
        .order('created_at', { ascending: false });
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setTenants(data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTenants();
  }, [loadTenants]);

  const updateGovernance = async (
    restaurantId: string,
    updates: {
      status?: string;
      subscription_tier?: string;
      subscription_status?: string;
    }
  ) => {
    setBusyId(restaurantId);
    setError(null);
    try {
      const { error: rpcError } = await supabase.rpc('admin_update_restaurant_governance', {
        p_restaurant_id: restaurantId,
        p_status: updates.status,
        p_subscription_tier: updates.subscription_tier,
        p_subscription_status: updates.subscription_status,
      });
      if (rpcError) {
        setError(rpcError.message);
        return;
      }
      await loadTenants();
    } finally {
      setBusyId(null);
    }
  };

  const filtered = tenants.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.slug.toLowerCase().includes(q) ||
      item.city.toLowerCase().includes(q)
    );
  });

  return (
    <DashboardShell mode="admin">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {t.admin.tenantTableTitle}
          </h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.common.search}
                className="rounded-lg border border-slate-200 py-1.5 pr-3 pl-8 text-xs focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => void loadTenants()}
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
                <th className="px-4 py-3 font-semibold">Restaurant</th>
                <th className="px-4 py-3 font-semibold">Tenant Status</th>
                <th className="px-4 py-3 font-semibold">Tier</th>
                <th className="px-4 py-3 font-semibold">Billing Status</th>
                <th className="px-4 py-3 font-semibold">City</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    {t.common.loading}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                filtered.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{tenant.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">/r/{tenant.slug}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <StatusBadge value={tenant.status} />
                        <select
                          aria-label={`Tenant status for ${tenant.name}`}
                          disabled={busyId === tenant.id}
                          value={tenant.status}
                          onChange={(e) =>
                            void updateGovernance(tenant.id, { status: e.target.value })
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                        >
                          <option value="pending_review">pending_review</option>
                          <option value="active">active</option>
                          <option value="suspended">suspended</option>
                          <option value="archived">archived</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Subscription tier for ${tenant.name}`}
                        disabled={busyId === tenant.id}
                        value={tenant.subscription_tier}
                        onChange={(e) =>
                          void updateGovernance(tenant.id, { subscription_tier: e.target.value })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                      >
                        <option value="starter">starter</option>
                        <option value="growth">growth</option>
                        <option value="enterprise">enterprise</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Subscription status for ${tenant.name}`}
                        disabled={busyId === tenant.id}
                        value={tenant.subscription_status}
                        onChange={(e) =>
                          void updateGovernance(tenant.id, {
                            subscription_status: e.target.value,
                          })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px]"
                      >
                        <option value="trial">trial</option>
                        <option value="active">active</option>
                        <option value="past_due">past_due</option>
                        <option value="canceled">canceled</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{tenant.city || '—'}</td>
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
