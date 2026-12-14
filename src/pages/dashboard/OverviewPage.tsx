import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Globe2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { DashboardShell } from '@/layouts/DashboardShell';
import { StatusBadge } from '@/components/StatusBadge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';
import type { RestaurantDomain } from '@/types/database';

export function OverviewPage() {
  const { activeRestaurant, refreshWorkspace } = useAuth();
  const { t } = useLanguage();

  const [domains, setDomains] = useState<RestaurantDomain[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [cuisineType, setCuisineType] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState<'en' | 'ta'>('en');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState(false);

  useEffect(() => {
    if (!activeRestaurant) return;
    setName(activeRestaurant.name);
    setDescription(activeRestaurant.description);
    setCuisineType(activeRestaurant.cuisine_type);
    setContactEmail(activeRestaurant.contact_email);
    setContactPhone(activeRestaurant.contact_phone);
    setCity(activeRestaurant.city);
    setStateName(activeRestaurant.state);
    setDefaultLanguage(activeRestaurant.default_language === 'ta' ? 'ta' : 'en');

    supabase
      .from('restaurant_domains')
      .select('*')
      .eq('restaurant_id', activeRestaurant.id)
      .order('is_primary', { ascending: false })
      .then(({ data }) => {
        setDomains(data ?? []);
      });
  }, [activeRestaurant]);

  if (!activeRestaurant) {
    return (
      <DashboardShell mode="owner">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <h2 className="font-display text-xl font-bold text-slate-900">
            {t.onboarding.title}
          </h2>
          <p className="mt-2 text-sm text-slate-600">{t.onboarding.subtitle}</p>
          <Link
            to="/onboarding"
            className="mt-6 inline-flex items-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {t.onboarding.submitButton}
          </Link>
        </div>
      </DashboardShell>
    );
  }

  const verifiedDomains = domains.filter((d) => d.verification_status === 'verified');
  const primaryVerifiedDomain =
    verifiedDomains.find((d) => d.is_primary) ?? verifiedDomains[0] ?? null;

  const storefrontUrl = `${window.location.origin}/r/${activeRestaurant.slug}`;

  const handleCopyStorefront = async () => {
    try {
      await navigator.clipboard.writeText(storefrontUrl);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveDetails = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaveMessage(null);

    try {
      const { error } = await supabase
        .from('restaurants')
        .update({
          name: name.trim(),
          description: description.trim(),
          cuisine_type: cuisineType.trim(),
          contact_email: contactEmail.trim(),
          contact_phone: contactPhone.trim(),
          city: city.trim(),
          state: stateName.trim(),
          default_language: defaultLanguage,
        })
        .eq('id', activeRestaurant.id);

      if (error) {
        setSaveError(error.message);
        return;
      }

      await refreshWorkspace();
      setSaveMessage('Restaurant details updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell mode="owner">
      <div className="space-y-6">
        {/* KPI Cards */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {t.dashboard.kpiStatus}
              </span>
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-3">
              <StatusBadge value={activeRestaurant.status} />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {t.dashboard.kpiSubscription}
              </span>
              <Sparkles className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-3 flex items-center gap-2">
              <StatusBadge value={activeRestaurant.subscription_tier} />
              <StatusBadge value={activeRestaurant.subscription_status} />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {t.dashboard.kpiDomains}
              </span>
              <Globe2 className="h-4 w-4 text-sky-600" />
            </div>
            <p className="mt-2 font-display text-2xl font-bold text-slate-900">
              {verifiedDomains.length}{' '}
              <span className="text-sm font-normal text-slate-500">/ {domains.length}</span>
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                {t.dashboard.kpiRazorpay}
              </span>
              <CreditCard className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-3">
              <StatusBadge value={activeRestaurant.razorpay_onboarding_status} />
            </div>
          </div>
        </div>

        {/* Storefront Links */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">
            {t.dashboard.storefrontUrlTitle}
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-500">
                {t.dashboard.storefrontPathLabel}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <code className="truncate text-xs font-semibold text-slate-800">
                  /r/{activeRestaurant.slug}
                </code>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyStorefront}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    {copiedPath ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedPath ? t.common.copied : t.common.copy}</span>
                  </button>
                  <Link
                    to={`/r/${activeRestaurant.slug}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <span>{t.common.viewStorefront}</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold text-slate-500">
                {t.dashboard.primaryDomainLabel}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                {primaryVerifiedDomain ? (
                  <>
                    <code className="truncate text-xs font-semibold text-emerald-700">
                      https://{primaryVerifiedDomain.domain}
                    </code>
                    <StatusBadge value="verified" label={t.domains.statusVerified} />
                  </>
                ) : (
                  <>
                    <span className="text-xs text-slate-500">{t.dashboard.noPrimaryDomain}</span>
                    <Link
                      to="/dashboard/domains"
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      {t.nav.domains} →
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Editable Restaurant Profile */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">
            {t.dashboard.detailsTitle}
          </h2>
          <p className="mt-1 text-xs text-slate-500">{t.dashboard.detailsSubtitle}</p>

          {saveError && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {saveError}
            </div>
          )}
          {saveMessage && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {saveMessage}
            </div>
          )}

          <form onSubmit={handleSaveDetails} className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {t.onboarding.restaurantName}
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {t.onboarding.cuisineType}
              </label>
              <input
                type="text"
                value={cuisineType}
                onChange={(e) => setCuisineType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Authentic South Indian & wood-fired specialties..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {t.onboarding.contactEmail}
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {t.onboarding.contactPhone}
              </label>
              <input
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {t.onboarding.city}
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {t.onboarding.state}
              </label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                {t.onboarding.defaultLanguage}
              </label>
              <select
                value={defaultLanguage}
                onChange={(e) => setDefaultLanguage(e.target.value === 'ta' ? 'ta' : 'en')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="en">English</option>
                <option value="ta">தமிழ் (Tamil)</option>
              </select>
            </div>

            <div className="flex items-end justify-end sm:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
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
