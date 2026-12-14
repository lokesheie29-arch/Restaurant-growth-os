import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Globe2,
  Languages,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { PublicLayout } from '@/layouts/PublicLayout';
import { useLanguage } from '@/contexts/LanguageContext';
import { normalizeSlug } from '@/lib/validation';

export function LandingPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [slugInput, setSlugInput] = useState('');

  const handleStorefrontLookup = (e: FormEvent) => {
    e.preventDefault();
    const clean = normalizeSlug(slugInput);
    if (!clean) return;
    navigate(`/r/${clean}`);
  };

  const features = [
    {
      icon: ShieldCheck,
      title: t.landing.feature1Title,
      desc: t.landing.feature1Desc,
    },
    {
      icon: Globe2,
      title: t.landing.feature2Title,
      desc: t.landing.feature2Desc,
    },
    {
      icon: Languages,
      title: t.landing.feature3Title,
      desc: t.landing.feature3Desc,
    },
    {
      icon: CreditCard,
      title: t.landing.feature4Title,
      desc: t.landing.feature4Desc,
    },
  ];

  const tiers = [
    {
      name: 'Starter',
      badge: '14-Day Free Trial',
      desc: 'Ideal for single-outlet restaurants launching their branded storefront & custom domain.',
      items: [
        '1 Restaurant Tenant Workspace',
        'Custom Domain + DNS Verification',
        'English & Tamil Storefront',
        'PostgreSQL RLS Isolation',
      ],
    },
    {
      name: 'Growth',
      badge: 'Phase 2 Ready',
      featured: true,
      desc: 'Built for growing restaurants preparing for direct Razorpay settlements and multi-staff ops.',
      items: [
        'Multiple Verified Domains',
        'Direct Razorpay Account Readiness',
        'Immutable Tenant Audit Logs',
        'Priority Platform Verification',
      ],
    },
    {
      name: 'Enterprise',
      badge: 'Multi-Brand',
      desc: 'Tailored governance for hospitality groups operating multiple restaurant brands.',
      items: [
        'Multi-Tenant Brand Portfolio',
        'Platform Admin SLA Governance',
        'Dedicated Custom Domain Routing',
        'Full Audit & Compliance Trail',
      ],
    },
  ];

  return (
    <PublicLayout>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-600/20">
              {t.landing.heroBadge}
            </span>
            <h1 className="font-display mt-6 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              {t.landing.heroTitle}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
              {t.landing.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/signup"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 sm:w-auto"
              >
                <span>{t.landing.ctaPrimary}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 sm:w-auto"
              >
                {t.landing.ctaSecondary}
              </Link>
            </div>

            {/* Live Storefront Lookup */}
            <form
              onSubmit={handleStorefrontLookup}
              className="mx-auto mt-10 max-w-lg rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-xs"
            >
              <p className="mb-2 text-left text-xs font-semibold text-slate-600">
                {t.landing.storefrontLookupTitle}
              </p>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Store className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={slugInput}
                    onChange={(e) => setSlugInput(e.target.value)}
                    placeholder={t.landing.storefrontLookupPlaceholder}
                    className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 sm:text-sm"
                >
                  {t.landing.storefrontLookupButton}
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t.landing.featuresTitle}
          </h2>
        </div>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-indigo-200 hover:shadow-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Pricing / Plans */}
      <section id="pricing" className="border-t border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {t.landing.pricingTitle}
            </h2>
            <p className="mt-3 text-sm text-slate-600">{t.landing.pricingSubtitle}</p>
          </div>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {tiers.map((tier) => (
              <div
                key={tier.name}
                className={`flex flex-col justify-between rounded-2xl border p-6 ${
                  tier.featured
                    ? 'border-indigo-600 bg-indigo-50/30 ring-1 ring-indigo-600'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-bold text-slate-900">{tier.name}</h3>
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                      {tier.badge}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-slate-600">{tier.desc}</p>
                  <ul className="mt-6 space-y-2.5">
                    {tier.items.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-sm text-slate-700">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  to="/signup"
                  className={`mt-8 inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    tier.featured
                      ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                      : 'border border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {t.landing.ctaPrimary}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
