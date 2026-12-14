import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { DashboardShell } from '@/layouts/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';
import type { RestaurantDomain } from '@/types/database';

export function AdminDomainsPage() {
  const { t } = useLanguage();
  const [domains, setDomains] = useState<RestaurantDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDomains = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data, error: fetchError } = await supabase
        .from('restaurant_domains')
        .select('*')
        .order('created_at', { ascending: false });
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setDomains(data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDomains();
  }, [loadDomains]);

  const handleAdminVerify = async (
    domainId: string,
    status: 'verified' | 'failed' | 'pending',
    failureReason?: string
  ) => {
    setBusyId(domainId);
    setError(null);
    try {
      const { error: rpcError } = await supabase.rpc('admin_verify_domain', {
        p_domain_id: domainId,
        p_verification_status: status,
        p_failure_reason: failureReason,
      });
      if (rpcError) {
        setError(rpcError.message);
        return;
      }
      await loadDomains();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <DashboardShell mode="admin">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {t.admin.domainQueueTitle}
          </h2>
          <button
            type="button"
            onClick={() => void loadDomains()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{t.common.refresh}</span>
          </button>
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
                <th className="px-4 py-3 font-semibold">Domain</th>
                <th className="px-4 py-3 font-semibold">Method</th>
                <th className="px-4 py-3 font-semibold">Verification Token</th>
                <th className="px-4 py-3 font-semibold">{t.common.status}</th>
                <th className="px-4 py-3 font-semibold">{t.common.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    {t.common.loading}
                  </td>
                </tr>
              ) : domains.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    {t.common.noData}
                  </td>
                </tr>
              ) : (
                domains.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">{item.domain}</td>
                    <td className="px-4 py-3 uppercase text-slate-600">{item.verification_method}</td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {item.verification_token}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge value={item.verification_status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleAdminVerify(item.id, 'verified')}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {t.admin.approveVerify}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() =>
                            void handleAdminVerify(
                              item.id,
                              'failed',
                              'DNS verification record did not match'
                            )
                          }
                          className="rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          {t.admin.markFailed}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleAdminVerify(item.id, 'pending')}
                          className="rounded border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {t.admin.resetPending}
                        </button>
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
