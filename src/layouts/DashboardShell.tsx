import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Building2,
  ChefHat,
  ClipboardList,
  CreditCard,
  ExternalLink,
  Globe2,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusCircle,
  ScrollText,
  ShieldCheck,
  UserCog,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { LanguageSwitch } from '@/components/LanguageSwitch';
import { StatusBadge } from '@/components/StatusBadge';

export function DashboardShell({
  children,
  mode = 'owner',
}: {
  children: React.ReactNode;
  mode?: 'owner' | 'admin';
}) {
  const {
    profile,
    restaurants,
    activeRestaurant,
    selectedRestaurantId,
    setSelectedRestaurantId,
    isSuperAdmin,
    signOut,
  } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const ownerNav = [
    { to: '/dashboard', label: t.nav.overview, icon: LayoutDashboard, end: true },
    { to: '/dashboard/menu', label: t.nav.menu, icon: UtensilsCrossed, end: false },
    { to: '/dashboard/orders', label: t.nav.orders, icon: ClipboardList, end: false },
    { to: '/dashboard/domains', label: t.nav.domains, icon: Globe2, end: false },
    {
      to: '/dashboard/billing-readiness',
      label: t.nav.razorpayReadiness,
      icon: CreditCard,
      end: false,
    },
    { to: '/dashboard/audit', label: t.nav.auditLogs, icon: ScrollText, end: false },
    { to: '/dashboard/profile', label: t.nav.profile, icon: UserCog, end: false },
  ];

  const adminNav = [
    { to: '/admin', label: t.nav.overview, icon: ShieldCheck, end: true },
    { to: '/admin/tenants', label: t.nav.tenants, icon: Building2, end: false },
    { to: '/admin/domains', label: t.nav.domainQueue, icon: Globe2, end: false },
    { to: '/admin/audit', label: t.nav.platformAudit, icon: ScrollText, end: false },
  ];

  const navItems = mode === 'admin' ? adminNav : ownerNav;

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-slate-900 text-slate-100">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-white">
              <ChefHat className="h-4 w-4" />
            </div>
            <span className="font-display text-sm font-bold tracking-tight text-white">
              {t.brand.name}
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {mode === 'owner' && restaurants.length > 0 && (
          <div className="border-b border-slate-800 px-4 py-4">
            <label className="mb-1.5 block text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              {t.dashboard.activeRestaurant}
            </label>
            <select
              value={selectedRestaurantId ?? ''}
              onChange={(e) => setSelectedRestaurantId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-white focus:border-indigo-400 focus:outline-none"
            >
              {restaurants.map(({ restaurant }) => (
                <option key={restaurant.id} value={restaurant.id}>
                  {restaurant.name} ({restaurant.slug})
                </option>
              ))}
            </select>
            <div className="mt-2.5 flex items-center justify-between gap-2">
              {activeRestaurant && <StatusBadge value={activeRestaurant.status} />}
              {activeRestaurant && (
                <Link
                  to={`/r/${activeRestaurant.slug}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200"
                >
                  <span>{t.common.viewStorefront}</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              )}
            </div>
            <Link
              to="/onboarding"
              className="mt-3 flex items-center gap-1.5 text-xs font-medium text-slate-300 transition hover:text-white"
            >
              <PlusCircle className="h-3.5 w-3.5 text-indigo-400" />
              <span>{t.dashboard.registerAnother}</span>
            </Link>
          </div>
        )}

        <nav className="space-y-1 px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {isSuperAdmin && (
          <div className="mx-3 mt-2 border-t border-slate-800 pt-3">
            {mode === 'owner' ? (
              <Link
                to="/admin"
                className="flex items-center gap-2.5 rounded-lg bg-amber-500/10 px-3 py-2.5 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/20 transition hover:bg-amber-500/20"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{t.nav.superAdmin}</span>
              </Link>
            ) : (
              <Link
                to="/dashboard"
                className="flex items-center gap-2.5 rounded-lg bg-slate-800 px-3 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>{t.nav.dashboard}</span>
              </Link>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-slate-800 p-4">
        <div className="mb-3 rounded-lg bg-slate-800/70 p-3">
          <p className="text-[11px] text-slate-400">{t.common.signedInAs}</p>
          <p className="truncate text-xs font-semibold text-white">
            {profile?.full_name || profile?.email}
          </p>
          <p className="truncate text-[11px] text-slate-400">{profile?.email}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{t.common.signOut}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 shrink-0">{sidebarContent}</aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-base font-bold text-slate-900 sm:text-lg">
              {mode === 'admin' ? t.admin.title : t.dashboard.welcome}
            </h1>
          </div>
          <div className="flex items-center gap-2.5">
            <LanguageSwitch compact />
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
