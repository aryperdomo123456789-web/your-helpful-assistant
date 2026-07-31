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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity: string | null
          entity_id: string | null
          id: string
          payload: Json | null
          venue_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          payload?: Json | null
          venue_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity?: string | null
          entity_id?: string | null
          id?: string
          payload?: Json | null
          venue_id?: string | null
        }
        Relationships: []
      }
      cards: {
        Row: {
          claim_token: string
          created_at: string
          id: string
          numbers: Json
          owner_id: string | null
          owner_label: string | null
          paid: boolean
          price: number
          round_id: string
          serial: string
          sold_by: string | null
          source: Database["public"]["Enums"]["card_source"]
          venue_id: string
        }
        Insert: {
          claim_token?: string
          created_at?: string
          id?: string
          numbers: Json
          owner_id?: string | null
          owner_label?: string | null
          paid?: boolean
          price?: number
          round_id: string
          serial: string
          sold_by?: string | null
          source?: Database["public"]["Enums"]["card_source"]
          venue_id: string
        }
        Update: {
          claim_token?: string
          created_at?: string
          id?: string
          numbers?: Json
          owner_id?: string | null
          owner_label?: string | null
          paid?: boolean
          price?: number
          round_id?: string
          serial?: string
          sold_by?: string | null
          source?: Database["public"]["Enums"]["card_source"]
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      draws: {
        Row: {
          ball: number
          created_at: string
          drawn_by: string | null
          id: string
          position: number
          round_id: string
        }
        Insert: {
          ball: number
          created_at?: string
          drawn_by?: string | null
          id?: string
          position: number
          round_id: string
        }
        Update: {
          ball?: number
          created_at?: string
          drawn_by?: string | null
          id?: string
          position?: number
          round_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "draws_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draws_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds_public"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger: {
        Row: {
          actor_id: string | null
          amount: number
          card_id: string | null
          created_at: string
          id: string
          note: string | null
          round_id: string | null
          type: Database["public"]["Enums"]["ledger_type"]
          venue_id: string
        }
        Insert: {
          actor_id?: string | null
          amount: number
          card_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          round_id?: string | null
          type: Database["public"]["Enums"]["ledger_type"]
          venue_id: string
        }
        Update: {
          actor_id?: string | null
          amount?: number
          card_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          round_id?: string | null
          type?: Database["public"]["Enums"]["ledger_type"]
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          phone: string | null
          updated_at: string
          venue_id: string | null
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
          venue_id?: string | null
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          venue_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      round_seeds: {
        Row: {
          created_at: string
          round_id: string
          server_seed: string
        }
        Insert: {
          created_at?: string
          round_id: string
          server_seed: string
        }
        Update: {
          created_at?: string
          round_id?: string
          server_seed?: string
        }
        Relationships: [
          {
            foreignKeyName: "round_seeds_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: true
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_seeds_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: true
            referencedRelation: "rounds_public"
            referencedColumns: ["id"]
          },
        ]
      }
      rounds: {
        Row: {
          auto_draw: boolean
          card_price: number
          code: string
          created_at: string
          created_by: string | null
          drawn_numbers: number[]
          finished_at: string | null
          id: string
          mode: Database["public"]["Enums"]["round_mode"]
          pot: number
          prize_double_percent: number
          prize_full_percent: number
          prize_line_percent: number
          prize_percent: number
          sales_close_at: string | null
          scheduled_at: string
          seed_revealed_at: string | null
          server_seed_hash: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["round_status"]
          updated_at: string
          venue_id: string
        }
        Insert: {
          auto_draw?: boolean
          card_price?: number
          code: string
          created_at?: string
          created_by?: string | null
          drawn_numbers?: number[]
          finished_at?: string | null
          id?: string
          mode?: Database["public"]["Enums"]["round_mode"]
          pot?: number
          prize_double_percent?: number
          prize_full_percent?: number
          prize_line_percent?: number
          prize_percent?: number
          sales_close_at?: string | null
          scheduled_at?: string
          seed_revealed_at?: string | null
          server_seed_hash?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["round_status"]
          updated_at?: string
          venue_id: string
        }
        Update: {
          auto_draw?: boolean
          card_price?: number
          code?: string
          created_at?: string
          created_by?: string | null
          drawn_numbers?: number[]
          finished_at?: string | null
          id?: string
          mode?: Database["public"]["Enums"]["round_mode"]
          pot?: number
          prize_double_percent?: number
          prize_full_percent?: number
          prize_line_percent?: number
          prize_percent?: number
          sales_close_at?: string | null
          scheduled_at?: string
          seed_revealed_at?: string | null
          server_seed_hash?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["round_status"]
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rounds_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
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
          venue_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
          venue_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
          venue_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      venues: {
        Row: {
          active: boolean
          address: string | null
          auto_draw_seconds: number
          card_price: number
          created_at: string
          id: string
          is_online: boolean
          max_cards_per_player: number
          min_guaranteed_pot: number
          name: string
          prize_double_percent: number
          prize_full_percent: number
          prize_line_percent: number
          prize_percent: number
          reserve_percent: number
          round_interval_minutes: number
          slug: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          address?: string | null
          auto_draw_seconds?: number
          card_price?: number
          created_at?: string
          id?: string
          is_online?: boolean
          max_cards_per_player?: number
          min_guaranteed_pot?: number
          name: string
          prize_double_percent?: number
          prize_full_percent?: number
          prize_line_percent?: number
          prize_percent?: number
          reserve_percent?: number
          round_interval_minutes?: number
          slug: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          auto_draw_seconds?: number
          card_price?: number
          created_at?: string
          id?: string
          is_online?: boolean
          max_cards_per_player?: number
          min_guaranteed_pot?: number
          name?: string
          prize_double_percent?: number
          prize_full_percent?: number
          prize_line_percent?: number
          prize_percent?: number
          reserve_percent?: number
          round_interval_minutes?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          actor_id: string | null
          amount: number
          balance_after: number
          card_id: string | null
          created_at: string
          id: string
          note: string | null
          reference: string | null
          round_id: string | null
          type: Database["public"]["Enums"]["wallet_tx_type"]
          user_id: string
          wallet_id: string
        }
        Insert: {
          actor_id?: string | null
          amount: number
          balance_after: number
          card_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          reference?: string | null
          round_id?: string | null
          type: Database["public"]["Enums"]["wallet_tx_type"]
          user_id: string
          wallet_id: string
        }
        Update: {
          actor_id?: string | null
          amount?: number
          balance_after?: number
          card_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          reference?: string | null
          round_id?: string | null
          type?: Database["public"]["Enums"]["wallet_tx_type"]
          user_id?: string
          wallet_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wallet_transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          balance: number
          blocked: boolean
          created_at: string
          id: string
          total_deposited: number
          total_withdrawn: number
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          blocked?: boolean
          created_at?: string
          id?: string
          total_deposited?: number
          total_withdrawn?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          blocked?: boolean
          created_at?: string
          id?: string
          total_deposited?: number
          total_withdrawn?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      winners: {
        Row: {
          ball_count: number
          card_id: string
          confirmed_by: string | null
          created_at: string
          id: string
          pattern: Database["public"]["Enums"]["win_pattern"]
          prize: number
          round_id: string
        }
        Insert: {
          ball_count?: number
          card_id: string
          confirmed_by?: string | null
          created_at?: string
          id?: string
          pattern: Database["public"]["Enums"]["win_pattern"]
          prize?: number
          round_id: string
        }
        Update: {
          ball_count?: number
          card_id?: string
          confirmed_by?: string | null
          created_at?: string
          id?: string
          pattern?: Database["public"]["Enums"]["win_pattern"]
          prize?: number
          round_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "winners_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "winners_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "winners_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds_public"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      rounds_public: {
        Row: {
          auto_draw: boolean | null
          card_price: number | null
          code: string | null
          created_at: string | null
          drawn_numbers: number[] | null
          finished_at: string | null
          id: string | null
          mode: Database["public"]["Enums"]["round_mode"] | null
          pot: number | null
          prize_double_percent: number | null
          prize_full_percent: number | null
          prize_line_percent: number | null
          prize_percent: number | null
          sales_close_at: string | null
          scheduled_at: string | null
          seed_revealed_at: string | null
          server_seed: string | null
          server_seed_hash: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["round_status"] | null
          updated_at: string | null
          venue_id: string | null
        }
        Insert: {
          auto_draw?: boolean | null
          card_price?: number | null
          code?: string | null
          created_at?: string | null
          drawn_numbers?: number[] | null
          finished_at?: string | null
          id?: string | null
          mode?: Database["public"]["Enums"]["round_mode"] | null
          pot?: number | null
          prize_double_percent?: number | null
          prize_full_percent?: number | null
          prize_line_percent?: number | null
          prize_percent?: number | null
          sales_close_at?: string | null
          scheduled_at?: string | null
          seed_revealed_at?: string | null
          server_seed?: never
          server_seed_hash?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["round_status"] | null
          updated_at?: string | null
          venue_id?: string | null
        }
        Update: {
          auto_draw?: boolean | null
          card_price?: number | null
          code?: string | null
          created_at?: string | null
          drawn_numbers?: number[] | null
          finished_at?: string | null
          id?: string | null
          mode?: Database["public"]["Enums"]["round_mode"] | null
          pot?: number | null
          prize_double_percent?: number | null
          prize_full_percent?: number | null
          prize_line_percent?: number | null
          prize_percent?: number | null
          sales_close_at?: string | null
          scheduled_at?: string | null
          seed_revealed_at?: string | null
          server_seed?: never
          server_seed_hash?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["round_status"] | null
          updated_at?: string | null
          venue_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rounds_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      revealed_seed: { Args: { _round_id: string }; Returns: string }
      staff_venue: { Args: { _user_id: string }; Returns: string }
      wallet_move: {
        Args: {
          _actor_id?: string
          _amount: number
          _card_id?: string
          _note?: string
          _reference?: string
          _round_id?: string
          _type: Database["public"]["Enums"]["wallet_tx_type"]
          _user_id: string
        }
        Returns: {
          actor_id: string | null
          amount: number
          balance_after: number
          card_id: string | null
          created_at: string
          id: string
          note: string | null
          reference: string | null
          round_id: string | null
          type: Database["public"]["Enums"]["wallet_tx_type"]
          user_id: string
          wallet_id: string
        }
        SetofOptions: {
          from: "*"
          to: "wallet_transactions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "bar" | "player"
      card_source: "app" | "printed"
      ledger_type: "card_sale" | "prize_payout" | "adjustment" | "refund"
      round_mode: "venue" | "online"
      round_status:
        | "scheduled"
        | "selling"
        | "running"
        | "paused"
        | "finished"
        | "cancelled"
      wallet_tx_type:
        | "deposit"
        | "withdrawal"
        | "card_purchase"
        | "prize"
        | "refund"
        | "adjustment"
      win_pattern: "line" | "double_line" | "full_house"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "bar", "player"],
      card_source: ["app", "printed"],
      ledger_type: ["card_sale", "prize_payout", "adjustment", "refund"],
      round_mode: ["venue", "online"],
      round_status: [
        "scheduled",
        "selling",
        "running",
        "paused",
        "finished",
        "cancelled",
      ],
      wallet_tx_type: [
        "deposit",
        "withdrawal",
        "card_purchase",
        "prize",
        "refund",
        "adjustment",
      ],
      win_pattern: ["line", "double_line", "full_house"],
    },
  },
} as const
