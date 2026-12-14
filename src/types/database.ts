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
      menu_categories: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name_en: string;
          name_ta: string;
          restaurant_id: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name_en: string;
          name_ta?: string;
          restaurant_id: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name_en?: string;
          name_ta?: string;
          restaurant_id?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'menu_categories_restaurant_id_fkey';
            columns: ['restaurant_id'];
            isOneToOne: false;
            referencedRelation: 'restaurants';
            referencedColumns: ['id'];
          },
        ];
      };
      menu_items: {
        Row: {
          category_id: string | null;
          created_at: string;
          description_en: string;
          description_ta: string;
          id: string;
          image_url: string;
          is_available: boolean;
          is_veg: boolean;
          name_en: string;
          name_ta: string;
          price_paise: number;
          restaurant_id: string;
          sort_order: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          category_id?: string | null;
          created_at?: string;
          description_en?: string;
          description_ta?: string;
          id?: string;
          image_url?: string;
          is_available?: boolean;
          is_veg?: boolean;
          name_en: string;
          name_ta?: string;
          price_paise: number;
          restaurant_id: string;
          sort_order?: number;
          updated_at?: string;
        };
        Update: {
          category_id?: string | null;
          created_at?: string;
          description_en?: string;
          description_ta?: string;
          id?: string;
          image_url?: string;
          is_available?: boolean;
          is_veg?: boolean;
          name_en?: string;
          name_ta?: string;
          price_paise?: number;
          restaurant_id?: string;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'menu_items_category_id_fkey';
            columns: ['category_id'];
            isOneToOne: false;
            referencedRelation: 'menu_categories';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'menu_items_restaurant_id_fkey';
            columns: ['restaurant_id'];
            isOneToOne: false;
            referencedRelation: 'restaurants';
            referencedColumns: ['id'];
          },
        ];
      };
      order_items: {
        Row: {
          created_at: string;
          id: string;
          item_name_en: string;
          item_name_ta: string;
          line_total_paise: number;
          menu_item_id: string | null;
          order_id: string;
          quantity: number;
          restaurant_id: string;
          unit_price_paise: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          item_name_en: string;
          item_name_ta?: string;
          line_total_paise: number;
          menu_item_id?: string | null;
          order_id: string;
          quantity: number;
          restaurant_id: string;
          unit_price_paise: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          item_name_en?: string;
          item_name_ta?: string;
          line_total_paise?: number;
          menu_item_id?: string | null;
          order_id?: string;
          quantity?: number;
          restaurant_id?: string;
          unit_price_paise?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'order_items_menu_item_id_fkey';
            columns: ['menu_item_id'];
            isOneToOne: false;
            referencedRelation: 'menu_items';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'order_items_order_id_fkey';
            columns: ['order_id'];
            isOneToOne: false;
            referencedRelation: 'orders';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'order_items_restaurant_id_fkey';
            columns: ['restaurant_id'];
            isOneToOne: false;
            referencedRelation: 'restaurants';
            referencedColumns: ['id'];
          },
        ];
      };
      orders: {
        Row: {
          created_at: string;
          currency: string;
          customer_name: string;
          customer_phone: string;
          id: string;
          notes: string;
          order_number: string;
          order_type: string;
          payment_method: string;
          payment_status: string;
          razorpay_order_id: string | null;
          razorpay_payment_id: string | null;
          restaurant_id: string;
          status: string;
          subtotal_paise: number;
          table_or_address: string;
          tax_paise: number;
          total_paise: number;
          tracking_token: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          currency?: string;
          customer_name: string;
          customer_phone: string;
          id?: string;
          notes?: string;
          order_number: string;
          order_type: string;
          payment_method: string;
          payment_status?: string;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          restaurant_id: string;
          status?: string;
          subtotal_paise: number;
          table_or_address?: string;
          tax_paise?: number;
          total_paise: number;
          tracking_token?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          customer_name?: string;
          customer_phone?: string;
          id?: string;
          notes?: string;
          order_number?: string;
          order_type?: string;
          payment_method?: string;
          payment_status?: string;
          razorpay_order_id?: string | null;
          razorpay_payment_id?: string | null;
          restaurant_id?: string;
          status?: string;
          subtotal_paise?: number;
          table_or_address?: string;
          tax_paise?: number;
          total_paise?: number;
          tracking_token?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'orders_restaurant_id_fkey';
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
          accept_pay_at_counter: boolean;
          accepting_orders: boolean;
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
          razorpay_key_id: string;
          razorpay_mode: string;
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
          accept_pay_at_counter?: boolean;
          accepting_orders?: boolean;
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
          razorpay_key_id?: string;
          razorpay_mode?: string;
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
          accept_pay_at_counter?: boolean;
          accepting_orders?: boolean;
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
          razorpay_key_id?: string;
          razorpay_mode?: string;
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
      create_customer_order: {
        Args: {
          p_customer_name: string;
          p_customer_phone: string;
          p_items?: Json;
          p_notes?: string;
          p_order_type: string;
          p_payment_method?: string;
          p_restaurant_id: string;
          p_table_or_address?: string;
        };
        Returns: Json;
      };
      get_public_menu: {
        Args: { p_restaurant_id: string };
        Returns: Json;
      };
      get_public_order_status: {
        Args: { p_order_id: string; p_tracking_token: string };
        Returns: Json;
      };
      get_public_storefront: {
        Args: { p_domain?: string; p_slug?: string };
        Returns: {
          accept_pay_at_counter: boolean;
          accepting_orders: boolean;
          city: string;
          country: string;
          cuisine_type: string;
          default_language: string;
          description: string;
          id: string;
          name: string;
          primary_domain: string | null;
          razorpay_enabled: boolean;
          razorpay_key_id: string;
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
      save_restaurant_razorpay_config: {
        Args: {
          p_accept_pay_at_counter?: boolean;
          p_accepting_orders?: boolean;
          p_account_label?: string;
          p_key_id: string;
          p_key_secret?: string;
          p_mode?: string;
          p_restaurant_id: string;
          p_webhook_secret?: string;
        };
        Returns: Database['public']['Tables']['restaurants']['Row'];
      };
      server_get_razorpay_credentials: {
        Args: { p_restaurant_id: string };
        Returns: {
          key_id: string;
          key_secret: string;
          mode: string;
          restaurant_id: string;
          webhook_secret: string;
        }[];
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
      update_order_status: {
        Args: { p_order_id: string; p_status: string };
        Returns: Database['public']['Tables']['orders']['Row'];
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
export type MenuCategory = Database['public']['Tables']['menu_categories']['Row'];
export type MenuItem = Database['public']['Tables']['menu_items']['Row'];
export type Order = Database['public']['Tables']['orders']['Row'];
export type OrderItem = Database['public']['Tables']['order_items']['Row'];
export type PublicStorefront =
  Database['public']['Functions']['get_public_storefront']['Returns'][number];

export interface PublicMenuCategory {
  id: string;
  name_en: string;
  name_ta: string;
  sort_order: number;
}

export interface PublicMenuItem {
  id: string;
  category_id: string | null;
  name_en: string;
  name_ta: string;
  description_en: string;
  description_ta: string;
  price_paise: number;
  is_veg: boolean;
  is_available: boolean;
  image_url: string;
  sort_order: number;
}

export interface PublicMenuPayload {
  categories: PublicMenuCategory[];
  items: PublicMenuItem[];
}

export interface PublicOrderCreated {
  order_id: string;
  order_number: string;
  tracking_token: string;
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  status: string;
  payment_method: string;
  payment_status: string;
}

export interface PublicOrderDetails {
  id: string;
  restaurant_id: string;
  order_number: string;
  customer_name: string;
  order_type: string;
  subtotal_paise: number;
  tax_paise: number;
  total_paise: number;
  payment_method: string;
  payment_status: string;
  status: string;
  created_at: string;
  items: {
    id: string;
    item_name_en: string;
    item_name_ta: string;
    unit_price_paise: number;
    quantity: number;
    line_total_paise: number;
  }[];
}
