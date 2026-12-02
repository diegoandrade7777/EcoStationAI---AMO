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
      activity_log: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          created_at: string
          id: string
          record_id: string | null
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          record_id?: string | null
          table_name: string
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          alert_threshold: number
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert_threshold?: number
          id?: number
          updated_at?: string
        }
        Update: {
          alert_threshold?: number
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      citizens: {
        Row: {
          created_at: string
          id: string
          name: string
          ra: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          ra: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          ra?: string
          status?: string
        }
        Relationships: []
      }
      discards: {
        Row: {
          category: string
          citizen_id: string
          confidence: number
          confirmation_id: string | null
          created_at: string
          destination: string
          id: string
          material: string
          operator_id: string
          points: number
          station_id: string | null
          status: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          category: string
          citizen_id: string
          confidence: number
          confirmation_id?: string | null
          created_at?: string
          destination: string
          id?: string
          material: string
          operator_id: string
          points?: number
          station_id?: string | null
          status: string
          weight_kg?: number | null
        }
        Update: {
          category?: string
          citizen_id?: string
          confidence?: number
          confirmation_id?: string | null
          created_at?: string
          destination?: string
          id?: string
          material?: string
          operator_id?: string
          points?: number
          station_id?: string | null
          status?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "discards_citizen_id_fkey"
            columns: ["citizen_id"]
            isOneToOne: false
            referencedRelation: "citizen_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discards_citizen_id_fkey"
            columns: ["citizen_id"]
            isOneToOne: false
            referencedRelation: "citizens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discards_citizen_id_fkey"
            columns: ["citizen_id"]
            isOneToOne: false
            referencedRelation: "ecopoint_wallets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discards_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
        ]
      }
      equipment: {
        Row: {
          created_at: string
          id: string
          identifier: string
          last_maintenance: string | null
          name: string
          next_maintenance: string | null
          notes: string
          station_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          identifier?: string
          last_maintenance?: string | null
          name: string
          next_maintenance?: string | null
          notes?: string
          station_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          identifier?: string
          last_maintenance?: string | null
          name?: string
          next_maintenance?: string | null
          notes?: string
          station_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "equipment_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
        ]
      }
      material_rules: {
        Row: {
          active: boolean
          category: string
          destination: string | null
          points: number | null
          price_per_kg: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          destination?: string | null
          points?: number | null
          price_per_kg?: number | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          category?: string
          destination?: string | null
          points?: number | null
          price_per_kg?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      reward_categories: {
        Row: {
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          id: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      reward_events: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          redemption_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          redemption_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          redemption_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reward_events_redemption_id_fkey"
            columns: ["redemption_id"]
            isOneToOne: false
            referencedRelation: "reward_redemptions"
            referencedColumns: ["id"]
          },
        ]
      }
      reward_redemptions: {
        Row: {
          cancelled_at: string | null
          category_id: string
          citizen_id: string
          code: string
          conditions: string
          created_at: string
          discount_brl: number | null
          expires_at: string | null
          id: string
          operator_id: string
          points: number
          request_id: string
          reward_id: string
          reward_title: string
          station_id: string | null
          status: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          category_id: string
          citizen_id: string
          code?: string
          conditions: string
          created_at?: string
          discount_brl?: number | null
          expires_at?: string | null
          id?: string
          operator_id: string
          points: number
          request_id: string
          reward_id: string
          reward_title: string
          station_id?: string | null
          status?: string
          used_at?: string | null
        }
        Update: {
          cancelled_at?: string | null
          category_id?: string
          citizen_id?: string
          code?: string
          conditions?: string
          created_at?: string
          discount_brl?: number | null
          expires_at?: string | null
          id?: string
          operator_id?: string
          points?: number
          request_id?: string
          reward_id?: string
          reward_title?: string
          station_id?: string | null
          status?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reward_redemptions_citizen_id_fkey"
            columns: ["citizen_id"]
            isOneToOne: false
            referencedRelation: "citizen_balances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_redemptions_citizen_id_fkey"
            columns: ["citizen_id"]
            isOneToOne: false
            referencedRelation: "citizens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_redemptions_citizen_id_fkey"
            columns: ["citizen_id"]
            isOneToOne: false
            referencedRelation: "ecopoint_wallets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reward_redemptions_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
        ]
      }
      rewards: {
        Row: {
          active: boolean
          authorized_operation: boolean
          category_id: string
          conditions: string
          cost_points: number
          created_at: string
          description: string
          discount_brl: number | null
          id: string
          image_url: string | null
          stock: number
          title: string
          updated_at: string
          validity_days: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          authorized_operation?: boolean
          category_id: string
          conditions?: string
          cost_points?: number
          created_at?: string
          description?: string
          discount_brl?: number | null
          id?: string
          image_url?: string | null
          stock?: number
          title: string
          updated_at?: string
          validity_days?: number | null
        }
        Update: {
          active?: boolean
          authorized_operation?: boolean
          category_id?: string
          conditions?: string
          cost_points?: number
          created_at?: string
          description?: string
          discount_brl?: number | null
          id?: string
          image_url?: string | null
          stock?: number
          title?: string
          updated_at?: string
          validity_days?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "rewards_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "reward_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      stations: {
        Row: {
          address: string
          created_at: string
          description: string
          id: string
          last_seen_at: string | null
          latitude: number | null
          location: string
          longitude: number | null
          name: string
          responsible: string
          status: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          created_at?: string
          description?: string
          id?: string
          last_seen_at?: string | null
          latitude?: number | null
          location?: string
          longitude?: number | null
          name: string
          responsible?: string
          status?: string
        }
        Update: {
          address?: string
          created_at?: string
          description?: string
          id?: string
          last_seen_at?: string | null
          latitude?: number | null
          location?: string
          longitude?: number | null
          name?: string
          responsible?: string
          status?: string
        }
        Relationships: []
      }
      telemetry_readings: {
        Row: {
          compartment: string
          fill_percent: number
          id: string
          recorded_at: string
          station_id: string
        }
        ComputedFields: never
        Insert: {
          compartment: string
          fill_percent: number
          id?: string
          recorded_at?: string
          station_id: string
        }
        Update: {
          compartment?: string
          fill_percent?: number
          id?: string
          recorded_at?: string
          station_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "telemetry_readings_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      category_stats: {
        Row: {
          bloqueado_count: number | null
          category: string | null
          destination: string | null
          discard_count: number | null
          lava_seca_count: number | null
          points: number | null
          price_per_kg: number | null
          rule_points: number | null
          seco_count: number | null
          weight_kg: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      citizen_balances: {
        Row: {
          created_at: string | null
          discard_count: number | null
          id: string | null
          name: string | null
          points: number | null
          ra: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          discard_count?: never
          id?: string | null
          name?: string | null
          points?: never
          ra?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string | null
          discard_count?: never
          id?: string | null
          name?: string | null
          points?: never
          ra?: string | null
          status?: string | null
        }
        Relationships: []
      }
      ecopoint_movements: {
        Row: {
          amount: number | null
          citizen_id: string | null
          created_at: string | null
          description: string | null
          id: string | null
          kind: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      ecopoint_wallets: {
        Row: {
          balance: number | null
          earned: number | null
          id: string | null
          name: string | null
          ra: string | null
          spent: number | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          balance?: never
          earned?: never
          id?: string | null
          name?: string | null
          ra?: string | null
          spent?: never
          status?: string | null
        }
        Update: {
          balance?: never
          earned?: never
          id?: string | null
          name?: string | null
          ra?: string | null
          spent?: never
          status?: string | null
        }
        Relationships: []
      }
      latest_telemetry: {
        Row: {
          compartment: string | null
          fill_percent: number | null
          id: string | null
          recorded_at: string | null
          station_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "telemetry_readings_station_id_fkey"
            columns: ["station_id"]
            isOneToOne: false
            referencedRelation: "stations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      confirm_discard:
        | {
            Args: {
              _category: string
              _citizen_id: string
              _confidence: number
              _material: string
              _station_id: string
            }
            Returns: {
              category: string
              citizen_id: string
              confidence: number
              confirmation_id: string | null
              created_at: string
              destination: string
              id: string
              material: string
              operator_id: string
              points: number
              station_id: string | null
              status: string
              weight_kg: number | null
            }
            SetofOptions: {
              from: "*"
              to: "discards"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              _category: string
              _citizen_id: string
              _confidence: number
              _confirmation_id: string
              _material: string
              _station_id: string
            }
            Returns: {
              category: string
              citizen_id: string
              confidence: number
              confirmation_id: string | null
              created_at: string
              destination: string
              id: string
              material: string
              operator_id: string
              points: number
              station_id: string | null
              status: string
              weight_kg: number | null
            }
            SetofOptions: {
              from: "*"
              to: "discards"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      esg_dashboard: {
        Args: {
          _end: string
          _start: string
          _station_id?: string
          _timezone?: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_staff: { Args: { _user_id: string }; Returns: boolean }
      manage_redemption: {
        Args: { _action: string; _code: string }
        Returns: {
          cancelled_at: string | null
          category_id: string
          citizen_id: string
          code: string
          conditions: string
          created_at: string
          discount_brl: number | null
          expires_at: string | null
          id: string
          operator_id: string
          points: number
          request_id: string
          reward_id: string
          reward_title: string
          station_id: string | null
          status: string
          used_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "reward_redemptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      redeem_reward: {
        Args: {
          _citizen_id: string
          _request_id: string
          _reward_id: string
          _station_id?: string
        }
        Returns: {
          cancelled_at: string | null
          category_id: string
          citizen_id: string
          code: string
          conditions: string
          created_at: string
          discount_brl: number | null
          expires_at: string | null
          id: string
          operator_id: string
          points: number
          request_id: string
          reward_id: string
          reward_title: string
          station_id: string | null
          status: string
          used_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "reward_redemptions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rewards_dashboard: {
        Args: { _end: string; _start: string; _station_id?: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "operador"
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
      app_role: ["admin", "operador"],
    },
  },
} as const
