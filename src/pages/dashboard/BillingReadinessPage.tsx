import { useEffect, useState, type FormEvent } from 'react';
import { CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '@/layouts/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';

export function BillingReadinessPage() {
  const { activeRestaurant, refreshWorkspace } = useAuth();
  const { t } = useLanguage();

  const [keyId, setKeyId] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [mode, setMode] = useState<'test' | 'live'>('test');
  const [accountLabel, setAccountLabel] = useState('');
  const [acceptPayAtCounter, setAcceptPayAtCounter] = useState(true);
  const [acceptingOrders, setAcceptingOrders] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activeRestaurant) return;
    setKeyId(activeRestaurant.razorpay_key_id || '');
    setMode(activeRestaurant.razorpay_mode === 'live' ? 'live' : 'test');
    setAccountLabel(activeRestaurant.razorpay_account_label || '');
    setAcceptPayAtCounter(activeRestaurant.accept_pay_at_counter);
    setAcceptingOrders(activeRestaurant.accepting_orders);
    setKeySecret('');
    setWebhookSecret('');
  }, [activeRestaurant]);

  const handleSavePaymentConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRestaurant) return;
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    try {
      const { error: rpcErr } = await supabase.rpc('save_restaurant_razorpay_config', {
        p_restaurant_id: activeRestaurant.id,
        p_key_id: keyId.trim(),
        p_key_secret: keySecret.trim() || undefined,
        p_webhook_secret: webhookSecret.trim() || undefined,
        p_mode: mode,
        p_account_label: accountLabel.trim(),
        p_accept_pay_at_counter: acceptPayAtCounter,
        p_accepting_orders: acceptingOrders,
      });

      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }

      setKeySecret('');
      setWebhookSecret('');
      await refreshWorkspace();
      setSavedMsg('Payment and Razorpay settings updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell mode="owner">
      <div className="space-y-6">
        {/* Subscription Summary (Platform-Governed) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {t.dashboard.billingTitle}
          </h2>
          <p className="mt-1 text-xs text-slate-500">{t.dashboard.billingSubtitle}</p>

          {activeRestaurant && (
            <div className="mt-6 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-500">Subscription Tier</p>
                <div className="mt-2">
                  <StatusBadge value={activeRestaurant.subscription_tier} />
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-500">Billing Status</p>
                <div className="mt-2">
                  <StatusBadge value={activeRestaurant.subscription_status} />
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-500">Trial Ends</p>
                <p className="mt-2 text-sm font-semibold text-slate-900">
                  {new Date(activeRestaurant.trial_ends_at).toLocaleDateString()}
                </p>
              </div>
            </div>
          )}

          <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <span>{t.dashboard.billingProtectedNote}</span>
          </div>
        </div>

        {/* Individual Restaurant Razorpay Account Configuration */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-slate-900">
                  {t.dashboard.razorpayFutureTitle}
                </h3>
                <p className="mt-1 text-xs text-slate-600">{t.dashboard.razorpayFutureDesc}</p>
              </div>
            </div>
            <StatusBadge
              value={activeRestaurant?.razorpay_onboarding_status ?? 'not_started'}
            />
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
          {savedMsg && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {savedMsg}
            </div>
          )}

          <form onSubmit={handleSavePaymentConfig} className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Razorpay Merchant Label
              </label>
              <input
                type="text"
                value={accountLabel}
                onChange={(e) => setAccountLabel(e.target.value)}
                placeholder="Aroma Kitchen Razorpay"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Razorpay Mode
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value === 'live' ? 'live' : 'test')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="test">Test Mode (rzp_test_...)</option>
                <option value="live">Live Mode (rzp_live_...)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Razorpay Key ID (Publishable)
              </label>
              <input
                type="text"
                value={keyId}
                onChange={(e) => setKeyId(e.target.value)}
                placeholder="rzp_test_..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Razorpay Key Secret (Write-only, server-side)
              </label>
              <input
                type="password"
                value={keySecret}
                onChange={(e) => setKeySecret(e.target.value)}
                placeholder={
                  activeRestaurant?.razorpay_onboarding_status === 'connected'
                    ? '•••••••• (leave blank to keep existing)'
                    : 'Enter Razorpay Key Secret'
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Razorpay Webhook Secret (Optional, for /api/razorpay/webhook)
              </label>
              <input
                type="password"
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder="Optional webhook signing secret"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-6 sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={acceptingOrders}
                  onChange={(e) => setAcceptingOrders(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Accept online storefront orders</span>
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={acceptPayAtCounter}
                  onChange={(e) => setAcceptPayAtCounter(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <span>Allow Pay at Counter / Cash on Pickup</span>
              </label>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-4 sm:col-span-2">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Webhook endpoint: /api/razorpay/webhook</span>
              </div>
              <button
                type="submit"
                disabled={saving || !activeRestaurant}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? t.common.saving : t.common.save}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardShell>
  );
}
