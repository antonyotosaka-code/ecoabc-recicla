export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      businesses: {
        Row: {
          address: string
          created_at: string
          district: string
          id: string
          name: string
          phone: string
          price_per_bottle: number
          price_per_kg: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          created_at?: string
          district?: string
          id: string
          name: string
          phone?: string
          price_per_bottle?: number
          price_per_kg?: number
          updated_at?: string
        }
        Update: {
          address?: string
          created_at?: string
          district?: string
          id?: string
          name?: string
          phone?: string
          price_per_bottle?: number
          price_per_kg?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "businesses_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          pickup_id: string | null
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          pickup_id?: string | null
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          pickup_id?: string | null
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_pickup_id_fkey"
            columns: ["pickup_id"]
            isOneToOne: false
            referencedRelation: "pickup_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      pickup_requests: {
        Row: {
          address: string
          cancelled_at: string | null
          collected_at: string | null
          collector_id: string | null
          collector_name: string | null
          contact_name: string
          created_at: string
          district: string
          estimate_mode: string
          estimate_quantity: number | null
          id: string
          lat: number | null
          lng: number | null
          on_the_way_at: string | null
          phone: string
          photo_path: string | null
          pickup_date: string
          purchase_id: string | null
          reference: string
          scheduled_at: string | null
          status: Database["public"]["Enums"]["pickup_status"]
          user_id: string
          zone: string
        }
        ComputedFields: never
        Insert: {
          address: string
          cancelled_at?: string | null
          collected_at?: string | null
          collector_id?: string | null
          collector_name?: string | null
          contact_name: string
          created_at?: string
          district: string
          estimate_mode?: string
          estimate_quantity?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          on_the_way_at?: string | null
          phone: string
          photo_path?: string | null
          pickup_date: string
          purchase_id?: string | null
          reference?: string
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["pickup_status"]
          user_id: string
          zone?: string
        }
        Update: {
          address?: string
          cancelled_at?: string | null
          collected_at?: string | null
          collector_id?: string | null
          collector_name?: string | null
          contact_name?: string
          created_at?: string
          district?: string
          estimate_mode?: string
          estimate_quantity?: number | null
          id?: string
          lat?: number | null
          lng?: number | null
          on_the_way_at?: string | null
          phone?: string
          photo_path?: string | null
          pickup_date?: string
          purchase_id?: string | null
          reference?: string
          scheduled_at?: string | null
          status?: Database["public"]["Enums"]["pickup_status"]
          user_id?: string
          zone?: string
        }
        Relationships: [
          {
            foreignKeyName: "pickup_requests_collector_id_fkey"
            columns: ["collector_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pickup_requests_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pickup_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          payout_account: string | null
          payout_method: string | null
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          id: string
          payout_account?: string | null
          payout_method?: string | null
          phone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          payout_account?: string | null
          payout_method?: string | null
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchases: {
        Row: {
          amount: number
          business_id: string
          business_name: string
          cancelled_at: string | null
          claimed_at: string | null
          code: string
          created_at: string
          id: string
          paid_at: string | null
          payment_account: string | null
          payment_method: string | null
          payment_reference: string | null
          price_per_kg: number | null
          pricing_mode: string
          quantity: number
          seller_id: string | null
          seller_name: string | null
          status: Database["public"]["Enums"]["purchase_status"]
          unit_price: number
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          business_name: string
          cancelled_at?: string | null
          claimed_at?: string | null
          code: string
          created_at?: string
          id?: string
          paid_at?: string | null
          payment_account?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          price_per_kg?: number | null
          pricing_mode?: string
          quantity?: number
          seller_id?: string | null
          seller_name?: string | null
          status?: Database["public"]["Enums"]["purchase_status"]
          unit_price?: number
          weight_kg?: number | null
        }
        Update: {
          amount?: number
          business_id?: string
          business_name?: string
          cancelled_at?: string | null
          claimed_at?: string | null
          code?: string
          created_at?: string
          id?: string
          paid_at?: string | null
          payment_account?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          price_per_kg?: number | null
          pricing_mode?: string
          quantity?: number
          seller_id?: string | null
          seller_name?: string | null
          status?: Database["public"]["Enums"]["purchase_status"]
          unit_price?: number
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "purchases_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _ensure_team_business: { Args: { _user_id: string }; Returns: undefined }
      _issue_purchase: {
        Args: { _business_id: string; _mode: string; _quantity: number }
        Returns: {
          amount: number
          business_id: string
          business_name: string
          cancelled_at: string | null
          claimed_at: string | null
          code: string
          created_at: string
          id: string
          paid_at: string | null
          payment_account: string | null
          payment_method: string | null
          payment_reference: string | null
          price_per_kg: number | null
          pricing_mode: string
          quantity: number
          seller_id: string | null
          seller_name: string | null
          status: Database["public"]["Enums"]["purchase_status"]
          unit_price: number
          weight_kg: number | null
        }
        SetofOptions: {
          from: "*"
          to: "purchases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _setup_account: {
        Args: {
          _account_type: Database["public"]["Enums"]["app_role"]
          _address: string
          _business_name: string
          _district: string
          _full_name: string
          _phone: string
          _price_bottle: number
          _price_kg: number
          _user_id: string
        }
        Returns: undefined
      }
      add_collector: { Args: { _email: string }; Returns: undefined }
      assign_pickup: {
        Args: { _collector_id: string; _id: string; _zone: string }
        Returns: {
          address: string
          cancelled_at: string | null
          collected_at: string | null
          collector_id: string | null
          collector_name: string | null
          contact_name: string
          created_at: string
          district: string
          estimate_mode: string
          estimate_quantity: number | null
          id: string
          lat: number | null
          lng: number | null
          on_the_way_at: string | null
          phone: string
          photo_path: string | null
          pickup_date: string
          purchase_id: string | null
          reference: string
          scheduled_at: string | null
          status: Database["public"]["Enums"]["pickup_status"]
          user_id: string
          zone: string
        }
        SetofOptions: {
          from: "*"
          to: "pickup_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_pickup: {
        Args: { _id: string }
        Returns: {
          address: string
          cancelled_at: string | null
          collected_at: string | null
          collector_id: string | null
          collector_name: string | null
          contact_name: string
          created_at: string
          district: string
          estimate_mode: string
          estimate_quantity: number | null
          id: string
          lat: number | null
          lng: number | null
          on_the_way_at: string | null
          phone: string
          photo_path: string | null
          pickup_date: string
          purchase_id: string | null
          reference: string
          scheduled_at: string | null
          status: Database["public"]["Enums"]["pickup_status"]
          user_id: string
          zone: string
        }
        SetofOptions: {
          from: "*"
          to: "pickup_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_purchase: {
        Args: { _id: string }
        Returns: {
          amount: number
          business_id: string
          business_name: string
          cancelled_at: string | null
          claimed_at: string | null
          code: string
          created_at: string
          id: string
          paid_at: string | null
          payment_account: string | null
          payment_method: string | null
          payment_reference: string | null
          price_per_kg: number | null
          pricing_mode: string
          quantity: number
          seller_id: string | null
          seller_name: string | null
          status: Database["public"]["Enums"]["purchase_status"]
          unit_price: number
          weight_kg: number | null
        }
        SetofOptions: {
          from: "*"
          to: "purchases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_purchase: {
        Args: {
          _code: string
          _payment_account: string
          _payment_method: string
        }
        Returns: {
          amount: number
          business_id: string
          business_name: string
          cancelled_at: string | null
          claimed_at: string | null
          code: string
          created_at: string
          id: string
          paid_at: string | null
          payment_account: string | null
          payment_method: string | null
          payment_reference: string | null
          price_per_kg: number | null
          pricing_mode: string
          quantity: number
          seller_id: string | null
          seller_name: string | null
          status: Database["public"]["Enums"]["purchase_status"]
          unit_price: number
          weight_kg: number | null
        }
        SetofOptions: {
          from: "*"
          to: "purchases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_pickup: {
        Args: { _id: string; _mode: string; _quantity: number }
        Returns: {
          amount: number
          business_id: string
          business_name: string
          cancelled_at: string | null
          claimed_at: string | null
          code: string
          created_at: string
          id: string
          paid_at: string | null
          payment_account: string | null
          payment_method: string | null
          payment_reference: string | null
          price_per_kg: number | null
          pricing_mode: string
          quantity: number
          seller_id: string | null
          seller_name: string | null
          status: Database["public"]["Enums"]["purchase_status"]
          unit_price: number
          weight_kg: number | null
        }
        SetofOptions: {
          from: "*"
          to: "purchases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_purchase: {
        Args: { _mode: string; _quantity: number }
        Returns: {
          amount: number
          business_id: string
          business_name: string
          cancelled_at: string | null
          claimed_at: string | null
          code: string
          created_at: string
          id: string
          paid_at: string | null
          payment_account: string | null
          payment_method: string | null
          payment_reference: string | null
          price_per_kg: number | null
          pricing_mode: string
          quantity: number
          seller_id: string | null
          seller_name: string | null
          status: Database["public"]["Enums"]["purchase_status"]
          unit_price: number
          weight_kg: number | null
        }
        SetofOptions: {
          from: "*"
          to: "purchases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_purchase_preview: {
        Args: { _code: string }
        Returns: {
          amount: number
          business_name: string
          code: string
          pricing_mode: string
          quantity: number
          status: Database["public"]["Enums"]["purchase_status"]
          unit_price: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      list_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
        }[]
      }
      mark_notifications_read: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      mark_purchase_paid: {
        Args: { _id: string; _reference?: string }
        Returns: {
          amount: number
          business_id: string
          business_name: string
          cancelled_at: string | null
          claimed_at: string | null
          code: string
          created_at: string
          id: string
          paid_at: string | null
          payment_account: string | null
          payment_method: string | null
          payment_reference: string | null
          price_per_kg: number | null
          pricing_mode: string
          quantity: number
          seller_id: string | null
          seller_name: string | null
          status: Database["public"]["Enums"]["purchase_status"]
          unit_price: number
          weight_kg: number | null
        }
        SetofOptions: {
          from: "*"
          to: "purchases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      next_pickup_date: { Args: Record<PropertyKey, never>; Returns: string }
      register_account: {
        Args: {
          _account_type: Database["public"]["Enums"]["app_role"]
          _address?: string
          _business_name?: string
          _district?: string
          _full_name: string
          _phone: string
          _price_bottle?: number
          _price_kg?: number
        }
        Returns: undefined
      }
      remove_collector: { Args: { _user_id: string }; Returns: undefined }
      request_pickup: {
        Args: {
          _address: string
          _estimate_mode: string
          _estimate_quantity: number
          _lat?: number
          _lng?: number
          _phone: string
          _photo_path?: string
          _reference: string
          _zone: string
        }
        Returns: {
          address: string
          cancelled_at: string | null
          collected_at: string | null
          collector_id: string | null
          collector_name: string | null
          contact_name: string
          created_at: string
          district: string
          estimate_mode: string
          estimate_quantity: number | null
          id: string
          lat: number | null
          lng: number | null
          on_the_way_at: string | null
          phone: string
          photo_path: string | null
          pickup_date: string
          purchase_id: string | null
          reference: string
          scheduled_at: string | null
          status: Database["public"]["Enums"]["pickup_status"]
          user_id: string
          zone: string
        }
        SetofOptions: {
          from: "*"
          to: "pickup_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_pickup: {
        Args: { _id: string }
        Returns: {
          address: string
          cancelled_at: string | null
          collected_at: string | null
          collector_id: string | null
          collector_name: string | null
          contact_name: string
          created_at: string
          district: string
          estimate_mode: string
          estimate_quantity: number | null
          id: string
          lat: number | null
          lng: number | null
          on_the_way_at: string | null
          phone: string
          photo_path: string | null
          pickup_date: string
          purchase_id: string | null
          reference: string
          scheduled_at: string | null
          status: Database["public"]["Enums"]["pickup_status"]
          user_id: string
          zone: string
        }
        SetofOptions: {
          from: "*"
          to: "pickup_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "user" | "business" | "collector" | "admin"
      pickup_status:
        | "requested"
        | "collected"
        | "cancelled"
        | "scheduled"
        | "on_the_way"
      purchase_status: "pending" | "claimed" | "paid" | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["user", "business", "collector", "admin"],
      pickup_status: [
        "requested",
        "collected",
        "cancelled",
        "scheduled",
        "on_the_way",
      ],
      purchase_status: ["pending", "claimed", "paid", "cancelled"],
    },
  },
} as const
