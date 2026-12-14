import { CreditCard, Lock, ShieldCheck } from 'lucide-react';
import { DashboardShell } from '@/layouts/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';

export function BillingReadinessPage() {
  const { activeRestaurant } = useAuth();
  const { t } = useLanguage();

  return (
    <DashboardShell mode="owner">
      <div className="space-y-6">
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

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                {t.dashboard.razorpayFutureTitle}
              </h3>
              <p className="mt-1 text-sm text-slate-600">{t.dashboard.razorpayFutureDesc}</p>
              <div className="mt-4 flex items-center gap-2 text-xs text-slate-700">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>
                  Current Readiness Status:{' '}
                  <StatusBadge
                    value={activeRestaurant?.razorpay_onboarding_status ?? 'not_started'}
                  />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
