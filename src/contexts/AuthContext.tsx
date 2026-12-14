import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Profile, Restaurant, RestaurantMembership } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';

export interface OwnedRestaurant {
  restaurant: Restaurant;
  membership: RestaurantMembership;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  restaurants: OwnedRestaurant[];
  activeRestaurant: Restaurant | null;
  activeMembership: RestaurantMembership | null;
  selectedRestaurantId: string | null;
  setSelectedRestaurantId: (id: string) => void;
  loading: boolean;
  isSuperAdmin: boolean;
  refreshWorkspace: () => Promise<void>;
  updateProfile: (updates: {
    full_name?: string;
    phone?: string;
    preferred_language?: 'en' | 'ta';
  }) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const ACTIVE_TENANT_STORAGE_KEY = 'rgos_active_restaurant_id';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setLanguage } = useLanguage();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [restaurants, setRestaurants] = useState<OwnedRestaurant[]>([]);
  const [selectedRestaurantId, setSelectedRestaurantIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(ACTIVE_TENANT_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const loadWorkspaceForUser = useCallback(
    async (authUser: User | null) => {
      if (!authUser) {
        setProfile(null);
        setRestaurants([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        // 1. Fetch or safely initialize user's profile (never sets is_super_admin)
        let { data: profileRow, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();

        if (!profileRow && !profileError) {
          const metaName =
            typeof authUser.user_metadata?.full_name === 'string'
              ? authUser.user_metadata.full_name
              : '';
          const metaLang =
            authUser.user_metadata?.preferred_language === 'ta' ? 'ta' : 'en';

          const { data: createdProfile } = await supabase
            .from('profiles')
            .insert({
              id: authUser.id,
              email: authUser.email ?? '',
              full_name: metaName,
              preferred_language: metaLang,
            })
            .select('*')
            .single();
          profileRow = createdProfile ?? null;
        }

        setProfile(profileRow ?? null);
        if (profileRow?.preferred_language === 'en' || profileRow?.preferred_language === 'ta') {
          setLanguage(profileRow.preferred_language);
        }

        // 2. Fetch memberships strictly belonging to authUser and join verified restaurant rows via RLS
        const { data: membershipRows } = await supabase
          .from('restaurant_memberships')
          .select('*')
          .eq('user_id', authUser.id)
          .eq('status', 'active')
          .order('created_at', { ascending: true });

        if (!membershipRows || membershipRows.length === 0) {
          setRestaurants([]);
          return;
        }

        const restaurantIds = membershipRows.map((m) => m.restaurant_id);
        const { data: restaurantRows } = await supabase
          .from('restaurants')
          .select('*')
          .in('id', restaurantIds)
          .order('created_at', { ascending: true });

        const restaurantMap = new Map<string, Restaurant>();
        (restaurantRows ?? []).forEach((r) => restaurantMap.set(r.id, r));

        const combined: OwnedRestaurant[] = [];
        for (const m of membershipRows) {
          const rest = restaurantMap.get(m.restaurant_id);
          if (rest) {
            combined.push({ restaurant: rest, membership: m });
          }
        }
        setRestaurants(combined);

        // Keep selectedRestaurantId strictly scoped to verified memberships
        setSelectedRestaurantIdState((prev) => {
          if (prev && combined.some((c) => c.restaurant.id === prev)) {
            return prev;
          }
          const firstId = combined[0]?.restaurant.id ?? null;
          try {
            if (firstId) localStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, firstId);
            else localStorage.removeItem(ACTIVE_TENANT_STORAGE_KEY);
          } catch {
            // ignore storage errors
          }
          return firstId;
        });
      } finally {
        setLoading(false);
      }
    },
    [setLanguage]
  );

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session ?? null);
      const authUser = data.session?.user ?? null;
      setUser(authUser);
      void loadWorkspaceForUser(authUser);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession ?? null);
      const authUser = nextSession?.user ?? null;
      setUser(authUser);
      void loadWorkspaceForUser(authUser);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadWorkspaceForUser]);

  const setSelectedRestaurantId = useCallback(
    (id: string) => {
      if (!restaurants.some((r) => r.restaurant.id === id)) {
        return;
      }
      setSelectedRestaurantIdState(id);
      try {
        localStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, id);
      } catch {
        // ignore storage errors
      }
    },
    [restaurants]
  );

  const refreshWorkspace = useCallback(async () => {
    await loadWorkspaceForUser(user);
  }, [loadWorkspaceForUser, user]);

  const updateProfile = useCallback(
    async (updates: {
      full_name?: string;
      phone?: string;
      preferred_language?: 'en' | 'ta';
    }) => {
      if (!user) return { error: 'Not authenticated' };
      const { data, error } = await supabase
        .from('profiles')
        .update({
          ...(updates.full_name !== undefined ? { full_name: updates.full_name } : {}),
          ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
          ...(updates.preferred_language !== undefined
            ? { preferred_language: updates.preferred_language }
            : {}),
        })
        .eq('id', user.id)
        .select('*')
        .single();

      if (error) {
        return { error: error.message };
      }

      setProfile(data);
      if (data.preferred_language === 'en' || data.preferred_language === 'ta') {
        setLanguage(data.preferred_language);
      }
      return { error: null };
    },
    [setLanguage, user]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    try {
      localStorage.removeItem(ACTIVE_TENANT_STORAGE_KEY);
    } catch {
      // ignore
    }
    setProfile(null);
    setRestaurants([]);
    setSelectedRestaurantIdState(null);
  }, []);

  const activeEntry = useMemo(
    () =>
      restaurants.find((item) => item.restaurant.id === selectedRestaurantId) ??
      restaurants[0] ??
      null,
    [restaurants, selectedRestaurantId]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        restaurants,
        activeRestaurant: activeEntry?.restaurant ?? null,
        activeMembership: activeEntry?.membership ?? null,
        selectedRestaurantId: activeEntry?.restaurant.id ?? null,
        setSelectedRestaurantId,
        loading,
        isSuperAdmin: profile?.is_super_admin === true,
        refreshWorkspace,
        updateProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
