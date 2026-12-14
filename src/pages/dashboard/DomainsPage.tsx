import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Copy, Globe2, RefreshCw, Star, Trash2 } from 'lucide-react';
import { DashboardShell } from '@/layouts/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase, VERCEL_CNAME_TARGET } from '@/lib/supabase';
import { isValidDomain, normalizeDomain } from '@/lib/validation';
import type { RestaurantDomain } from '@/types/database';

export function DomainsPage() {
  const { activeRestaurant, session } = useAuth();
  const { t } = useLanguage();

  const [domains, setDomains] = useState<RestaurantDomain[]>([]);
  const [loading, setLoading] = useState(true);
  const [domainInput, setDomainInput] = useState('');
  const [method, setMethod] = useState<'dns_txt' | 'cname'>('dns_txt');
  const [isPrimary, setIsPrimary] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadDomains = useCallback(async () => {
    if (!activeRestaurant) {
      setDomains([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data, error: fetchError } = await supabase
        .from('restaurant_domains')
        .select('*')
        .eq('restaurant_id', activeRestaurant.id)
        .order('is_primary', { ascending: false })
        .order('created_at', { ascending: false });
      if (fetchError) {
        setError(fetchError.message);
      } else {
        setDomains(data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [activeRestaurant]);

  useEffect(() => {
    void loadDomains();
  }, [loadDomains]);

  const handleSubmitDomain = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRestaurant) return;
    setError(null);
    setNotice(null);

    const normalized = normalizeDomain(domainInput);
    if (!isValidDomain(normalized)) {
      setError('Please enter a valid domain name (e.g. order.yourrestaurant.com).');
      return;
    }

    setSubmitting(true);
    try {
      const { error: rpcError } = await supabase.rpc('submit_restaurant_domain', {
        p_restaurant_id: activeRestaurant.id,
        p_domain: normalized,
        p_verification_method: method,
        p_is_primary: isPrimary,
      });

      if (rpcError) {
        setError(rpcError.message);
        return;
      }

      setDomainInput('');
      setNotice(`Custom domain "${normalized}" added. Configure DNS records below and run verification.`);
      await loadDomains();
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestVerification = async (domainRow: RestaurantDomain) => {
    setError(null);
    setNotice(null);
    setBusyId(domainRow.id);

    try {
      // Step 1: Record verification request via secure RPC (sets status -> verifying & logs audit)
      const { error: rpcError } = await supabase.rpc('request_domain_verification', {
        p_domain_id: domainRow.id,
      });
      if (rpcError) {
        setError(rpcError.message);
        return;
      }

      // Step 2: Optionally probe server-side DNS verifier API if deployed on Vercel
      if (session?.access_token) {
        try {
          const res = await fetch('/api/verify-domain', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ domainId: domainRow.id }),
          });
          if (res.ok) {
            const payload = (await res.json()) as {
              verificationStatus?: string;
              message?: string;
            };
            if (payload.message) {
              setNotice(payload.message);
            }
          }
        } catch {
          // Local Vite dev server without /api serverless function: RPC state 'verifying' is already saved
        }
      }

      await loadDomains();
    } finally {
      setBusyId(null);
    }
  };

  const handleSetPrimary = async (domainId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(domainId);
    try {
      const { error: rpcError } = await supabase.rpc('set_primary_restaurant_domain', {
        p_domain_id: domainId,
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

  const handleDeleteDomain = async (domainId: string) => {
    setError(null);
    setNotice(null);
    setBusyId(domainId);
    try {
      const { error: delError } = await supabase
        .from('restaurant_domains')
        .delete()
        .eq('id', domainId);
      if (delError) {
        setError(delError.message);
        return;
      }
      await loadDomains();
    } finally {
      setBusyId(null);
    }
  };

  const copyToken = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <DashboardShell mode="owner">
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {t.domains.title}
              </h2>
              <p className="mt-1 text-xs text-slate-500">{t.domains.subtitle}</p>
            </div>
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
          {notice && (
            <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">
              {notice}
            </div>
          )}

          {/* Add Domain Form */}
          <form
            onSubmit={handleSubmitDomain}
            className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
          >
            <h3 className="text-sm font-bold text-slate-900">{t.domains.addTitle}</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Domain Hostname
                </label>
                <div className="relative">
                  <Globe2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    placeholder={t.domains.domainPlaceholder}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {t.domains.methodLabel}
                </label>
                <select
                  value={method}
                  onChange={(e) =>
                    setMethod(e.target.value === 'cname' ? 'cname' : 'dns_txt')
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                >
                  <option value="dns_txt">{t.domains.methodTxt}</option>
                  <option value="cname">{t.domains.methodCname}</option>
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>{t.domains.makePrimary}</span>
              </label>
              <button
                type="submit"
                disabled={submitting || !activeRestaurant}
                className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? t.common.loading : t.domains.submitDomain}
              </button>
            </div>
          </form>
        </div>

        {/* Configured Domains List */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h3 className="font-display text-base font-bold text-slate-900">
            {t.domains.listTitle}
          </h3>

          {loading ? (
            <p className="mt-4 text-sm text-slate-500">{t.common.loading}</p>
          ) : domains.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">{t.common.noData}</p>
          ) : (
            <div className="mt-4 space-y-4">
              {domains.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-4 transition hover:border-slate-300"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {item.domain}
                      </span>
                      <StatusBadge value={item.verification_status} />
                      {item.is_primary && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          <Star className="h-3 w-3 fill-indigo-600" />
                          <span>{t.domains.primaryBadge}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {item.verification_status !== 'verified' && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleRequestVerification(item)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
                        >
                          {t.domains.verifyNow}
                        </button>
                      )}
                      {!item.is_primary && (
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleSetPrimary(item.id)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {t.domains.setPrimary}
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDeleteDomain(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t.common.delete}</span>
                      </button>
                    </div>
                  </div>

                  {/* DNS Verification Guide */}
                  <div className="mt-4 rounded-lg bg-slate-50 p-3.5 text-xs text-slate-700">
                    <p className="font-semibold text-slate-900">
                      {t.domains.dnsInstructionsTitle}
                    </p>
                    <div className="mt-2 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          {t.domains.txtStep}{' '}
                          <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] ring-1 ring-slate-200">
                            {item.verification_token}
                          </code>
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyToken(item.id, item.verification_token)}
                          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium hover:bg-slate-100"
                        >
                          {copiedId === item.id ? (
                            <Check className="h-3 w-3 text-emerald-600" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{copiedId === item.id ? t.common.copied : t.common.copy}</span>
                        </button>
                      </div>
                      <div>
                        {t.domains.cnameStep}{' '}
                        <code className="rounded bg-white px-2 py-0.5 font-mono text-[11px] ring-1 ring-slate-200">
                          {item.expected_cname || VERCEL_CNAME_TARGET}
                        </code>
                      </div>
                      {item.failure_reason && (
                        <p className="text-rose-600">Reason: {item.failure_reason}</p>
                      )}
                      {item.last_checked_at && (
                        <p className="text-[11px] text-slate-500">
                          {t.domains.lastChecked}: {new Date(item.last_checked_at).toLocaleString()}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
