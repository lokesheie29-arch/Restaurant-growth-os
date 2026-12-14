import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, ChefHat, UserCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { isValidSlug, normalizeSlug } from '@/lib/validation';
import { LanguageSwitch } from '@/components/LanguageSwitch';

export function OnboardingPage() {
  const { profile, user, refreshWorkspace, updateProfile, setSelectedRestaurantId } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState<'en' | 'ta'>(
    profile?.preferred_language === 'ta' ? 'ta' : language
  );

  const [restaurantName, setRestaurantName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [cuisineType, setCuisineType] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [contactEmail, setContactEmail] = useState(user?.email ?? '');
  const [contactPhone, setContactPhone] = useState('');
  const [defaultLanguage, setDefaultLanguage] = useState<'en' | 'ta'>(language);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName((prev) => prev || profile.full_name);
      setPhone((prev) => prev || profile.phone);
    }
    if (user?.email) {
      setContactEmail((prev) => prev || user.email || '');
    }
  }, [profile, user]);

  const handleNameChange = (value: string) => {
    setRestaurantName(value);
    if (!slugTouched) {
      setSlug(normalizeSlug(value));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanSlug = normalizeSlug(slug);
    if (!isValidSlug(cleanSlug)) {
      setError(t.onboarding.slugHint);
      return;
    }

    setSubmitting(true);
    try {
      const { error: profileError } = await updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
        preferred_language: preferredLanguage,
      });

      if (profileError) {
        setError(profileError);
        return;
      }

      const { data: created, error: rpcError } = await supabase.rpc('register_restaurant', {
        p_name: restaurantName.trim(),
        p_slug: cleanSlug,
        p_cuisine_type: cuisineType.trim(),
        p_city: city.trim(),
        p_state: stateName.trim(),
        p_contact_email: contactEmail.trim(),
        p_contact_phone: contactPhone.trim(),
        p_default_language: defaultLanguage,
      });

      if (rpcError) {
        setError(rpcError.message);
        return;
      }

      await refreshWorkspace();
      if (created?.id) {
        setSelectedRestaurantId(created.id);
      }
      navigate('/dashboard');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <ChefHat className="h-5 w-5" />
            </div>
            <span className="font-display text-base font-bold text-slate-900">
              {t.brand.name}
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <LanguageSwitch compact />
            <Link
              to="/dashboard"
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              {t.nav.dashboard}
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="font-display text-2xl font-bold text-slate-900">{t.onboarding.title}</h1>
          <p className="mt-1.5 text-sm text-slate-600">{t.onboarding.subtitle}</p>

          {error && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-8">
            {/* Section 1: Owner Profile */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
              <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
                <UserCheck className="h-4 w-4 text-indigo-600" />
                <span>{t.onboarding.profileSectionTitle}</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {t.auth.fullNameLabel}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {t.auth.phoneLabel}
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {t.auth.preferredLanguageLabel}
                  </label>
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value === 'ta' ? 'ta' : 'en')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  >
                    <option value="en">English</option>
                    <option value="ta">தமிழ் (Tamil)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Section 2: Restaurant Registration */}
            <div>
              <div className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
                <Building2 className="h-4 w-4 text-indigo-600" />
                <span>{t.onboarding.restaurantSectionTitle}</span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {t.onboarding.restaurantName} *
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={restaurantName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Madras Spice Kitchen"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {t.onboarding.slug} *
                  </label>
                  <input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(normalizeSlug(e.target.value));
                    }}
                    placeholder="madras-spice-kitchen"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">{t.onboarding.slugHint}</p>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {t.onboarding.cuisineType}
                  </label>
                  <input
                    type="text"
                    value={cuisineType}
                    onChange={(e) => setCuisineType(e.target.value)}
                    placeholder="South Indian, Chettinad"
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

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {t.onboarding.city}
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Chennai"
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
                    placeholder="Tamil Nadu"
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
                    placeholder="+91 44 2815 0000"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-5">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {submitting ? t.onboarding.provisioning : t.onboarding.submitButton}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
