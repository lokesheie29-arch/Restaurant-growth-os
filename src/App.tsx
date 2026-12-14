import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { PLATFORM_DOMAIN } from '@/lib/supabase';
import { isPlatformHostname } from '@/lib/validation';

import { LandingPage } from '@/pages/public/LandingPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupPage } from '@/pages/auth/SignupPage';
import { OnboardingPage } from '@/pages/auth/OnboardingPage';
import { OverviewPage } from '@/pages/dashboard/OverviewPage';
import { MenuPage } from '@/pages/dashboard/MenuPage';
import { OrdersPage } from '@/pages/dashboard/OrdersPage';
import { ProfilePage } from '@/pages/dashboard/ProfilePage';
import { DomainsPage } from '@/pages/dashboard/DomainsPage';
import { BillingReadinessPage } from '@/pages/dashboard/BillingReadinessPage';
import { AuditLogsPage } from '@/pages/dashboard/AuditLogsPage';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminTenantsPage } from '@/pages/admin/AdminTenantsPage';
import { AdminDomainsPage } from '@/pages/admin/AdminDomainsPage';
import { AdminAuditPage } from '@/pages/admin/AdminAuditPage';
import { StorefrontPage } from '@/pages/storefront/StorefrontPage';

function AppRoutes() {
  const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
  const isCustomHost = !isPlatformHostname(hostname, PLATFORM_DOMAIN);

  if (isCustomHost) {
    return (
      <Routes>
        <Route path="*" element={<StorefrontPage customDomain={hostname} />} />
      </Routes>
    );
  }

  return (
    <Routes>
      {/* 1. Public SaaS website */}
      <Route path="/" element={<LandingPage />} />

      {/* 2. Authentication & Self-Service Onboarding */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <OnboardingPage />
          </ProtectedRoute>
        }
      />

      {/* 3. Restaurant Owner Dashboard */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute requireRestaurant>
            <OverviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/menu"
        element={
          <ProtectedRoute requireRestaurant>
            <MenuPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/orders"
        element={
          <ProtectedRoute requireRestaurant>
            <OrdersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/profile"
        element={
          <ProtectedRoute requireRestaurant>
            <ProfilePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/domains"
        element={
          <ProtectedRoute requireRestaurant>
            <DomainsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/billing-readiness"
        element={
          <ProtectedRoute requireRestaurant>
            <BillingReadinessPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard/audit"
        element={
          <ProtectedRoute requireRestaurant>
            <AuditLogsPage />
          </ProtectedRoute>
        }
      />

      {/* 4. Platform Administrator (Super Admin) */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute requireSuperAdmin>
            <AdminOverviewPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/tenants"
        element={
          <ProtectedRoute requireSuperAdmin>
            <AdminTenantsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/domains"
        element={
          <ProtectedRoute requireSuperAdmin>
            <AdminDomainsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/audit"
        element={
          <ProtectedRoute requireSuperAdmin>
            <AdminAuditPage />
          </ProtectedRoute>
        }
      />

      {/* 5. Restaurant Storefront */}
      <Route path="/r/:slug" element={<StorefrontPage />} />

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
