import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChefHat, Globe2, MapPin, ShieldCheck, Utensils } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useLanguage } from '@/contexts/LanguageContext';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import type { PublicStorefront } from '@/types/database';

export function StorefrontPage({ customDomain }: { customDomain?: string }) {
  const { slug } = useParams<{ slug: string }>();
  const { t, setLanguage } = useLanguage();
  const [storefront, setStorefront] = useState<PublicStorefront | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    async function loadStorefront() {
      setLoading(true);
      try {
        const { data, error } = await supabase.rpc('get_public_storefront', {
          p_slug: slug ?? undefined,
          p_domain: customDomain ?? undefined,
        });
        if (!mounted) return;
        if (error || !data || data.length === 0) {
          setStorefront(null);
        } else {
          const row = data[0];
          setStorefront(row);
          if (row.default_language === 'ta' || row.default_language === 'en') {
            setLanguage(row.default_language);
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadStorefront();
    return () => {
      mounted = false;
    };
  }, [slug, customDomain, setLanguage]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm text-slate-600 shadow-xs">
          {t.common.loading}
        </div>
      </div>
    );
  }

  if (!storefront) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-center">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <ChefHat className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            {t.storefront.notFoundTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{t.storefront.notFoundDesc}</p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            {t.common.backHome}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-base font-bold text-slate-900">{storefront.name}</p>
              <p className="text-[11px] text-slate-500">/{storefront.slug}</p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <LanguageSwitch compact />
            <Link
              to="/"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              {t.brand.name}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{t.storefront.badge}</span>
          </span>

          <h1 className="font-display mt-5 text-3xl font-extrabold text-slate-900 sm:text-4xl">
            {storefront.name}
          </h1>
          {storefront.description && (
            <p className="mt-3 max-w-2xl text-base text-slate-600">{storefront.description}</p>
          )}

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Utensils className="h-4 w-4 text-indigo-600" />
                <span>{t.storefront.cuisine}</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-slate-900">
                {storefront.cuisine_type || 'Multi-Cuisine'}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <MapPin className="h-4 w-4 text-indigo-600" />
                <span>{t.storefront.location}</span>
              </div>
              <p className="mt-2 text-sm font-semibold text-slate-900">
                {[storefront.city, storefront.state, storefront.country]
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <Globe2 className="h-4 w-4 text-indigo-600" />
                <span>{t.storefront.domainLabel}</span>
              </div>
              <p className="mt-2 truncate font-mono text-xs font-semibold text-slate-900">
                {storefront.primary_domain || `/r/${storefront.slug}`}
              </p>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-indigo-200 bg-indigo-50/70 p-5">
            <h2 className="text-sm font-bold text-indigo-950">
              {t.storefront.phase1NoticeTitle}
            </h2>
            <p className="mt-1 text-sm text-indigo-900/80">{t.storefront.phase1NoticeDesc}</p>
          </div>
        </div>
      </main>
    </div>
  );
}
