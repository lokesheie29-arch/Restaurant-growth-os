export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.1';
  };
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: string;
          metadata: NonNullable<Json>;
          restaurant_id: string | null;
          target_id: string;
          target_type: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          restaurant_id?: string | null;
          target_id: string;
          target_type: string;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          metadata?: NonNullable<Json>;
          restaurant_id?: string | null;
          target_id?: string;
          target_type?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_logs_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'audit_logs_restaurant_id_fkey';
            columns: ['restaurant_id'];
            isOneToOne: false;
            referencedRelation: 'restaurants';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          is_super_admin: boolean;
          phone: string;
          preferred_language: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email: string;
          full_name?: string;
          id: string;
          is_super_admin?: boolean;
          phone?: string;
          preferred_language?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          is_super_admin?: boolean;
          phone?: string;
          preferred_language?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      restaurant_domains: {
        Row: {
          created_at: string;
          domain: string;
          expected_cname: string;
          failure_reason: string | null;
          id: string;
          is_primary: boolean;
          last_checked_at: string | null;
          restaurant_id: string;
          submitted_by: string;
          updated_at: string;
          verification_method: string;
          verification_status: string;
          verification_token: string;
          verified_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          domain: string;
          expected_cname?: string;
          failure_reason?: string | null;
          id?: string;
          is_primary?: boolean;
          last_checked_at?: string | null;
          restaurant_id: string;
          submitted_by: string;
          updated_at?: string;
          verification_method?: string;
          verification_status?: string;
          verification_token?: string;
          verified_at?: string | null;
        };
        Update: {
          created_at?: string;
          domain?: string;
          expected_cname?: string;
          failure_reason?: string | null;
          id?: string;
          is_primary?: boolean;
          last_checked_at?: string | null;
          restaurant_id?: string;
          submitted_by?: string;
          updated_at?: string;
          verification_method?: string;
          verification_status?: string;
          verification_token?: string;
          verified_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'restaurant_domains_restaurant_id_fkey';
            columns: ['restaurant_id'];
            isOneToOne: false;
            referencedRelation: 'restaurants';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'restaurant_domains_submitted_by_fkey';
            columns: ['submitted_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      restaurant_memberships: {
        Row: {
          created_at: string;
          id: string;
          restaurant_id: string;
          role: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          restaurant_id: string;
          role: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          restaurant_id?: string;
          role?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'restaurant_memberships_restaurant_id_fkey';
            columns: ['restaurant_id'];
            isOneToOne: false;
            referencedRelation: 'restaurants';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'restaurant_memberships_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      restaurants: {
        Row: {
          city: string;
          contact_email: string;
          contact_phone: string;
          country: string;
          created_at: string;
          created_by: string;
          cuisine_type: string;
          default_language: string;
          description: string;
          id: string;
          name: string;
          razorpay_account_label: string;
          razorpay_onboarding_status: string;
          slug: string;
          state: string;
          status: string;
          subscription_status: string;
          subscription_tier: string;
          trial_ends_at: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          city?: string;
          contact_email?: string;
          contact_phone?: string;
          country?: string;
          created_at?: string;
          created_by: string;
          cuisine_type?: string;
          default_language?: string;
          description?: string;
          id?: string;
          name: string;
          razorpay_account_label?: string;
          razorpay_onboarding_status?: string;
          slug: string;
          state?: string;
          status?: string;
          subscription_status?: string;
          subscription_tier?: string;
          trial_ends_at?: string;
          updated_at?: string;
        };
        Update: {
          city?: string;
          contact_email?: string;
          contact_phone?: string;
          country?: string;
          created_at?: string;
          created_by?: string;
          cuisine_type?: string;
          default_language?: string;
          description?: string;
          id?: string;
          name?: string;
          razorpay_account_label?: string;
          razorpay_onboarding_status?: string;
          slug?: string;
          state?: string;
          status?: string;
          subscription_status?: string;
          subscription_tier?: string;
          trial_ends_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'restaurants_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      admin_update_restaurant_governance: {
        Args: {
          p_restaurant_id: string;
          p_status?: string;
          p_subscription_status?: string;
          p_subscription_tier?: string;
        };
        Returns: Database['public']['Tables']['restaurants']['Row'];
      };
      admin_verify_domain: {
        Args: {
          p_domain_id: string;
          p_failure_reason?: string;
          p_verification_status: string;
        };
        Returns: Database['public']['Tables']['restaurant_domains']['Row'];
      };
      get_public_storefront: {
        Args: { p_domain?: string; p_slug?: string };
        Returns: {
          city: string;
          country: string;
          cuisine_type: string;
          default_language: string;
          description: string;
          id: string;
          name: string;
          primary_domain: string | null;
          slug: string;
          state: string;
          status: string;
        }[];
      };
      register_restaurant: {
        Args: {
          p_city?: string;
          p_contact_email?: string;
          p_contact_phone?: string;
          p_cuisine_type?: string;
          p_default_language?: string;
          p_name: string;
          p_slug: string;
          p_state?: string;
        };
        Returns: Database['public']['Tables']['restaurants']['Row'];
      };
      request_domain_verification: {
        Args: { p_domain_id: string };
        Returns: Database['public']['Tables']['restaurant_domains']['Row'];
      };
      set_primary_restaurant_domain: {
        Args: { p_domain_id: string };
        Returns: Database['public']['Tables']['restaurant_domains']['Row'];
      };
      submit_restaurant_domain: {
        Args: {
          p_domain: string;
          p_is_primary?: boolean;
          p_restaurant_id: string;
          p_verification_method?: string;
        };
        Returns: Database['public']['Tables']['restaurant_domains']['Row'];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Restaurant = Database['public']['Tables']['restaurants']['Row'];
export type RestaurantMembership = Database['public']['Tables']['restaurant_memberships']['Row'];
export type RestaurantDomain = Database['public']['Tables']['restaurant_domains']['Row'];
export type AuditLog = Database['public']['Tables']['audit_logs']['Row'];
export type PublicStorefront = Database['public']['Functions']['get_public_storefront']['Returns'][number];
