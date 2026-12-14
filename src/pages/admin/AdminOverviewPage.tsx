import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, CheckCircle2, Globe2, ScrollText } from 'lucide-react';
import { DashboardShell } from '@/layouts/DashboardShell';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';

export function AdminOverviewPage() {
  const { t } = useLanguage();
  const [stats, setStats] = useState({
    totalTenants: 0,
    activeTenants: 0,
    pendingDomains: 0,
    auditEvents: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      setLoading(true);
      try {
        const [
          { count: totalTenants },
          { count: activeTenants },
          { count: pendingDomains },
          { count: auditEvents },
        ] = await Promise.all([
          supabase.from('restaurants').select('*', { count: 'exact', head: true }),
          supabase
            .from('restaurants')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'active'),
          supabase
            .from('restaurant_domains')
            .select('*', { count: 'exact', head: true })
            .in('verification_status', ['pending', 'verifying']),
          supabase.from('audit_logs').select('*', { count: 'exact', head: true }),
        ]);

        setStats({
          totalTenants: totalTenants ?? 0,
          activeTenants: activeTenants ?? 0,
          pendingDomains: pendingDomains ?? 0,
          auditEvents: auditEvents ?? 0,
        });
      } finally {
        setLoading(false);
      }
    }

    void loadStats();
  }, []);

  const cards = [
    {
      label: t.admin.kpiTotalTenants,
      value: stats.totalTenants,
      icon: Building2,
      to: '/admin/tenants',
    },
    {
      label: t.admin.kpiActiveTenants,
      value: stats.activeTenants,
      icon: CheckCircle2,
      to: '/admin/tenants',
    },
    {
      label: t.admin.kpiPendingDomains,
      value: stats.pendingDomains,
      icon: Globe2,
      to: '/admin/domains',
    },
    {
      label: t.admin.kpiAuditEvents,
      value: stats.auditEvents,
      icon: ScrollText,
      to: '/admin/audit',
    },
  ];

  return (
    <DashboardShell mode="admin">
      <div className="space-y-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="font-display text-lg font-bold text-slate-900">{t.admin.title}</h2>
          <p className="mt-1 text-xs text-slate-500">{t.admin.subtitle}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.label}
                to={c.to}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">{c.label}</span>
                  <Icon className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="font-display mt-3 text-3xl font-bold text-slate-900">
                  {loading ? '—' : c.value}
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </DashboardShell>
  );
}
