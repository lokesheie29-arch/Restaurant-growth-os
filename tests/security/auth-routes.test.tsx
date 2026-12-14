import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { LanguageProvider, useLanguage } from '@/contexts/LanguageContext';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import {
  formatInr,
  isPlatformHostname,
  isValidDomain,
  isValidSlug,
  normalizeDomain,
  normalizeSlug,
} from '@/lib/validation';

const mockAuthState = {
  session: null,
  user: null as { id: string; email?: string } | null,
  profile: null,
  restaurants: [] as unknown[],
  activeRestaurant: null,
  activeMembership: null,
  selectedRestaurantId: null,
  setSelectedRestaurantId: vi.fn(),
  loading: false,
  isSuperAdmin: false,
  refreshWorkspace: vi.fn(),
  updateProfile: vi.fn(),
  signOut: vi.fn(),
};

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => mockAuthState,
}));

function renderWithRouter(initialEntry: string, ui: React.ReactNode) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(
      <LanguageProvider>
        <MemoryRouter initialEntries={[initialEntry]}>{ui}</MemoryRouter>
      </LanguageProvider>
    );
  });

  return {
    container,
    cleanup: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe('Validation, Bilingual i18n, and Authentication-Protected Routes', () => {
  it('normalizes and validates restaurant slugs and custom domains', () => {
    expect(normalizeSlug('  Madras Spice & Co!  ')).toBe('madras-spice-co');
    expect(isValidSlug('madras-spice-co')).toBe(true);
    expect(isValidSlug('ab')).toBe(false);
    expect(isValidSlug('Invalid_Slug')).toBe(false);

    expect(normalizeDomain('HTTPS://Order.MadrasSpice.IN/menu?x=1')).toBe(
      'order.madrasspice.in'
    );
    expect(isValidDomain('order.madrasspice.in')).toBe(true);
    expect(isValidDomain('localhost')).toBe(false);
    expect(isPlatformHostname('localhost', 'restaurantgrowth.app')).toBe(true);
    expect(isPlatformHostname('order.madrasspice.in', 'restaurantgrowth.app')).toBe(false);
    expect(formatInr(15000)).toBe('₹150');
    expect(formatInr(15050)).toBe('₹150.50');
  });

  it('redirects unauthenticated users from /dashboard and /onboarding to /login', () => {
    mockAuthState.user = null;
    mockAuthState.isSuperAdmin = false;
    mockAuthState.restaurants = [];

    const { container, cleanup } = renderWithRouter(
      '/dashboard',
      <Routes>
        <Route path="/login" element={<div>Login Screen Marker</div>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute requireRestaurant>
              <div>Secret Owner Dashboard</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    );

    expect(container.textContent).toContain('Login Screen Marker');
    expect(container.textContent).not.toContain('Secret Owner Dashboard');
    cleanup();
  });

  it('blocks non-super-admin users from /admin route group', () => {
    mockAuthState.user = { id: 'user-1', email: 'owner@example.com' };
    mockAuthState.isSuperAdmin = false;

    const { container, cleanup } = renderWithRouter(
      '/admin',
      <Routes>
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireSuperAdmin>
              <div>Super Admin Secret Console</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    );

    expect(container.textContent).toContain('Super Admin Access Required');
    expect(container.textContent).not.toContain('Super Admin Secret Console');
    cleanup();
  });

  it('redirects authenticated user without a restaurant from /dashboard to /onboarding', () => {
    mockAuthState.user = { id: 'user-1', email: 'owner@example.com' };
    mockAuthState.isSuperAdmin = false;
    mockAuthState.restaurants = [];

    const { container, cleanup } = renderWithRouter(
      '/dashboard',
      <Routes>
        <Route path="/onboarding" element={<div>Onboarding Setup</div>} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute requireRestaurant>
              <div>Owner Console</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    );

    expect(container.textContent).toContain('Onboarding Setup');
    expect(container.textContent).not.toContain('Owner Console');
    cleanup();
  });

  it('switches UI strings between English and Tamil', () => {
    function LangProbe() {
      const { language, toggleLanguage, t } = useLanguage();
      return (
        <div>
          <span data-testid="lang">{language}</span>
          <span data-testid="title">{t.dashboard.welcome}</span>
          <button type="button" onClick={toggleLanguage}>
            toggle
          </button>
        </div>
      );
    }

    const { container, cleanup } = renderWithRouter('/', <LangProbe />);
    expect(container.querySelector('[data-testid="lang"]')?.textContent).toBe('en');
    expect(container.querySelector('[data-testid="title"]')?.textContent).toBe(
      'Restaurant Owner Console'
    );

    const button = container.querySelector('button')!;
    act(() => {
      button.click();
    });

    expect(container.querySelector('[data-testid="lang"]')?.textContent).toBe('ta');
    expect(container.querySelector('[data-testid="title"]')?.textContent).toBe(
      'உணவக உரிமையாளர் பலகம்'
    );
    cleanup();
  });
});
