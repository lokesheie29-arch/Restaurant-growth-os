import React from 'react';
import { Link } from 'react-router-dom';
import { ChefHat } from 'lucide-react';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { t } = useLanguage();
  const { user, isSuperAdmin } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <ChefHat className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-base font-bold tracking-tight text-slate-900">
                {t.brand.name}
              </span>
              <span className="ml-2 hidden rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 sm:inline-block">
                {t.brand.phaseBadge}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="/#features" className="transition hover:text-slate-900">
              {t.nav.features}
            </a>
            <a href="/#pricing" className="transition hover:text-slate-900">
              {t.nav.pricing}
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <LanguageSwitch compact />
            {user ? (
              <div className="flex items-center gap-2">
                {isSuperAdmin && (
                  <Link
                    to="/admin"
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                  >
                    {t.nav.superAdmin}
                  </Link>
                )}
                <Link
                  to="/dashboard"
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:text-sm"
                >
                  {t.nav.dashboard}
                </Link>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:text-sm"
                >
                  {t.nav.login}
                </Link>
                <Link
                  to="/signup"
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 sm:text-sm"
                >
                  {t.nav.getStarted}
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8">
          <p className="font-medium text-slate-600">
            {t.brand.name} — {t.brand.tagline}
          </p>
          <p>© {new Date().getFullYear()} Restaurant Growth OS. Supabase RLS + Vercel Ready.</p>
        </div>
      </footer>
    </div>
  );
}
