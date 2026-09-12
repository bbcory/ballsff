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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          body: string
          created_at: string
          id: string
        }
        Insert: {
          body: string
          created_at?: string
          id?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
        }
        Relationships: []
      }
      badge_definitions: {
        Row: {
          active: boolean
          color: string
          created_at: string
          description: string
          icon: string
          name: string
          slug: string
          sort_order: number
          tier: string
        }
        Insert: {
          active?: boolean
          color?: string
          created_at?: string
          description?: string
          icon?: string
          name: string
          slug: string
          sort_order?: number
          tier?: string
        }
        Update: {
          active?: boolean
          color?: string
          created_at?: string
          description?: string
          icon?: string
          name?: string
          slug?: string
          sort_order?: number
          tier?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          body: string
          created_at: string
          display_name: string
          id: string
          image_path: string | null
          team_name: string
          user_id: string
        }
        Insert: {
          body?: string
          created_at?: string
          display_name?: string
          id?: string
          image_path?: string | null
          team_name?: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          display_name?: string
          id?: string
          image_path?: string | null
          team_name?: string
          user_id?: string
        }
        Relationships: []
      }
      check_ins: {
        Row: {
          created_at: string
          display_name: string
          espn_team_id: number | null
          id: string
          team_name: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          espn_team_id?: number | null
          id?: string
          team_name?: string
        }
        Update: {
          created_at?: string
          display_name?: string
          espn_team_id?: number | null
          id?: string
          team_name?: string
        }
        Relationships: []
      }
      draft_picks: {
        Row: {
          created_at: string
          current_team_id: string
          id: string
          notes: string
          original_team_id: string
          round: number
          year: number
        }
        Insert: {
          created_at?: string
          current_team_id: string
          id?: string
          notes?: string
          original_team_id: string
          round: number
          year: number
        }
        Update: {
          created_at?: string
          current_team_id?: string
          id?: string
          notes?: string
          original_team_id?: string
          round?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "draft_picks_current_team_id_fkey"
            columns: ["current_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draft_picks_original_team_id_fkey"
            columns: ["original_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      espn_rank_snapshots: {
        Row: {
          created_at: string
          id: string
          ranks: Json
          snapshot_date: string
          week: number
        }
        Insert: {
          created_at?: string
          id?: string
          ranks?: Json
          snapshot_date: string
          week?: number
        }
        Update: {
          created_at?: string
          id?: string
          ranks?: Json
          snapshot_date?: string
          week?: number
        }
        Relationships: []
      }
      history_entries: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          season_year: number | null
          title: string
        }
        Insert: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          season_year?: number | null
          title: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          season_year?: number | null
          title?: string
        }
        Relationships: []
      }
      mock_drafts: {
        Row: {
          created_at: string
          espn_team_id: number | null
          id: string
          owner_key: string
          owner_name: string
          picks: Json
          rounds: number
          slot: number
          team_count: number
          title: string
        }
        Insert: {
          created_at?: string
          espn_team_id?: number | null
          id?: string
          owner_key: string
          owner_name?: string
          picks?: Json
          rounds?: number
          slot: number
          team_count?: number
          title?: string
        }
        Update: {
          created_at?: string
          espn_team_id?: number | null
          id?: string
          owner_key?: string
          owner_name?: string
          picks?: Json
          rounds?: number
          slot?: number
          team_count?: number
          title?: string
        }
        Relationships: []
      }
      mock_room_picks: {
        Row: {
          created_at: string
          drafted_by: string
          id: string
          is_ai: boolean
          nfl_team: string
          overall: number
          player_name: string
          player_rank: number
          position: string
          room_id: string
          round: number
          slot: number
          team_name: string
        }
        Insert: {
          created_at?: string
          drafted_by?: string
          id?: string
          is_ai?: boolean
          nfl_team?: string
          overall: number
          player_name: string
          player_rank?: number
          position?: string
          room_id: string
          round: number
          slot: number
          team_name?: string
        }
        Update: {
          created_at?: string
          drafted_by?: string
          id?: string
          is_ai?: boolean
          nfl_team?: string
          overall?: number
          player_name?: string
          player_rank?: number
          position?: string
          room_id?: string
          round?: number
          slot?: number
          team_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "mock_room_picks_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "mock_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_room_seats: {
        Row: {
          autopick: boolean
          claim_key: string
          created_at: string
          display_name: string
          id: string
          is_ai: boolean
          ready: boolean
          room_id: string
          slot: number
          team_name: string
          updated_at: string
        }
        Insert: {
          autopick?: boolean
          claim_key?: string
          created_at?: string
          display_name?: string
          id?: string
          is_ai?: boolean
          ready?: boolean
          room_id: string
          slot: number
          team_name?: string
          updated_at?: string
        }
        Update: {
          autopick?: boolean
          claim_key?: string
          created_at?: string
          display_name?: string
          id?: string
          is_ai?: boolean
          ready?: boolean
          room_id?: string
          slot?: number
          team_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mock_room_seats_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "mock_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      mock_rooms: {
        Row: {
          ai_speed_ms: number
          board: Json
          code: string
          created_at: string
          current_overall: number
          host_key: string
          id: string
          name: string
          noise: Json
          pick_deadline: string | null
          rounds: number
          seconds_per_pick: number
          status: string
          team_count: number
          updated_at: string
        }
        Insert: {
          ai_speed_ms?: number
          board?: Json
          code: string
          created_at?: string
          current_overall?: number
          host_key?: string
          id?: string
          name?: string
          noise?: Json
          pick_deadline?: string | null
          rounds?: number
          seconds_per_pick?: number
          status?: string
          team_count?: number
          updated_at?: string
        }
        Update: {
          ai_speed_ms?: number
          board?: Json
          code?: string
          created_at?: string
          current_overall?: number
          host_key?: string
          id?: string
          name?: string
          noise?: Json
          pick_deadline?: string | null
          rounds?: number
          seconds_per_pick?: number
          status?: string
          team_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      news_posts: {
        Row: {
          body: string
          created_at: string
          id: string
          pinned: boolean
          title: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          pinned?: boolean
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          pinned?: boolean
          title?: string
        }
        Relationships: []
      }
      player_ranking_snapshots: {
        Row: {
          created_at: string
          id: string
          label: string
          player_count: number
          players: Json
          source: string
        }
        Insert: {
          created_at?: string
          id?: string
          label?: string
          player_count?: number
          players?: Json
          source?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          player_count?: number
          players?: Json
          source?: string
        }
        Relationships: []
      }
      player_rankings: {
        Row: {
          created_at: string
          id: string
          name: string
          nfl_team: string
          position: string
          prev_rank: number | null
          rank: number
          source: string
          tier: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          nfl_team?: string
          position?: string
          prev_rank?: number | null
          rank: number
          source?: string
          tier?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          nfl_team?: string
          position?: string
          prev_rank?: number | null
          rank?: number
          source?: string
          tier?: string
        }
        Relationships: []
      }
      positional_ranking_editions: {
        Row: {
          created_at: string
          id: string
          intro: string
          label: string
          season: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          intro?: string
          label?: string
          season: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          intro?: string
          label?: string
          season?: number
          updated_at?: string
        }
        Relationships: []
      }
      positional_ranking_entries: {
        Row: {
          created_at: string
          edition_id: string
          id: string
          note: string
          position_group: string
          rank: number
          team_id: string
        }
        Insert: {
          created_at?: string
          edition_id: string
          id?: string
          note?: string
          position_group: string
          rank: number
          team_id: string
        }
        Update: {
          created_at?: string
          edition_id?: string
          id?: string
          note?: string
          position_group?: string
          rank?: number
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "positional_ranking_entries_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "positional_ranking_editions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positional_ranking_entries_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      power_ranking_entries: {
        Row: {
          id: string
          note: string
          rank: number
          team_id: string
          week_id: string
        }
        Insert: {
          id?: string
          note?: string
          rank: number
          team_id: string
          week_id: string
        }
        Update: {
          id?: string
          note?: string
          rank?: number
          team_id?: string
          week_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "power_ranking_entries_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "power_ranking_entries_week_id_fkey"
            columns: ["week_id"]
            isOneToOne: false
            referencedRelation: "power_ranking_weeks"
            referencedColumns: ["id"]
          },
        ]
      }
      power_ranking_weeks: {
        Row: {
          created_at: string
          id: string
          intro: string
          season: number
          week: number
        }
        Insert: {
          created_at?: string
          id?: string
          intro?: string
          season: number
          week: number
        }
        Update: {
          created_at?: string
          id?: string
          intro?: string
          season?: number
          week?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          espn_team_id: number | null
          updated_at: string
          user_id: string
          username: string
          username_key: string
        }
        Insert: {
          created_at?: string
          display_name?: string
          espn_team_id?: number | null
          updated_at?: string
          user_id: string
          username: string
          username_key: string
        }
        Update: {
          created_at?: string
          display_name?: string
          espn_team_id?: number | null
          updated_at?: string
          user_id?: string
          username?: string
          username_key?: string
        }
        Relationships: []
      }
      roster_players: {
        Row: {
          created_at: string
          espn_player_id: number | null
          id: string
          lineup_slot: string
          name: string
          nfl_team: string
          notes: string
          position: string
          sort_order: number
          team_id: string
        }
        Insert: {
          created_at?: string
          espn_player_id?: number | null
          id?: string
          lineup_slot?: string
          name: string
          nfl_team?: string
          notes?: string
          position?: string
          sort_order?: number
          team_id: string
        }
        Update: {
          created_at?: string
          espn_player_id?: number | null
          id?: string
          lineup_slot?: string
          name?: string
          nfl_team?: string
          notes?: string
          position?: string
          sort_order?: number
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "roster_players_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      rules_sections: {
        Row: {
          body: string
          created_at: string
          id: string
          sort_order: number
          title: string
        }
        Insert: {
          body?: string
          created_at?: string
          id?: string
          sort_order?: number
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      team_badges: {
        Row: {
          badge_slug: string
          created_at: string
          id: string
          note: string
          season: number | null
          source: string
          team_id: string
        }
        Insert: {
          badge_slug: string
          created_at?: string
          id?: string
          note?: string
          season?: number | null
          source?: string
          team_id: string
        }
        Update: {
          badge_slug?: string
          created_at?: string
          id?: string
          note?: string
          season?: number | null
          source?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_badges_badge_slug_fkey"
            columns: ["badge_slug"]
            isOneToOne: false
            referencedRelation: "badge_definitions"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "team_badges_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_branding: {
        Row: {
          created_at: string
          display_name: string | null
          espn_team_id: number
          image_path: string | null
          owner_user_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          espn_team_id: number
          image_path?: string | null
          owner_user_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          espn_team_id?: number
          image_path?: string | null
          owner_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      teams: {
        Row: {
          abbrev: string
          created_at: string
          dues_status: string
          espn_team_id: number | null
          id: string
          name: string
          owner_name: string
          sort_order: number
        }
        Insert: {
          abbrev: string
          created_at?: string
          dues_status?: string
          espn_team_id?: number | null
          id?: string
          name: string
          owner_name?: string
          sort_order?: number
        }
        Update: {
          abbrev?: string
          created_at?: string
          dues_status?: string
          espn_team_id?: number | null
          id?: string
          name?: string
          owner_name?: string
          sort_order?: number
        }
        Relationships: []
      }
      trade_items: {
        Row: {
          from_team_id: string
          id: string
          kind: string
          label: string
          pick_id: string | null
          player_id: string | null
          to_team_id: string
          trade_id: string
        }
        Insert: {
          from_team_id: string
          id?: string
          kind: string
          label?: string
          pick_id?: string | null
          player_id?: string | null
          to_team_id: string
          trade_id: string
        }
        Update: {
          from_team_id?: string
          id?: string
          kind?: string
          label?: string
          pick_id?: string | null
          player_id?: string | null
          to_team_id?: string
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_items_from_team_id_fkey"
            columns: ["from_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_items_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "draft_picks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_items_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "roster_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_items_to_team_id_fkey"
            columns: ["to_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_items_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "trades"
            referencedColumns: ["id"]
          },
        ]
      }
      trades: {
        Row: {
          created_at: string
          id: string
          note: string
          proposed_by: string
          resolved_at: string | null
          status: string
          team_a_id: string
          team_b_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          note?: string
          proposed_by?: string
          resolved_at?: string | null
          status?: string
          team_a_id: string
          team_b_id: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string
          proposed_by?: string
          resolved_at?: string | null
          status?: string
          team_a_id?: string
          team_b_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trades_team_a_id_fkey"
            columns: ["team_a_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trades_team_b_id_fkey"
            columns: ["team_b_id"]
            isOneToOne: false
            referencedRelation: "teams"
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
      weekly_awards: {
        Row: {
          created_at: string
          detail: string
          espn_team_id: number | null
          id: string
          is_override: boolean
          kind: string
          season: number
          team_name: string
          value: number
          week: number
        }
        Insert: {
          created_at?: string
          detail?: string
          espn_team_id?: number | null
          id?: string
          is_override?: boolean
          kind: string
          season: number
          team_name?: string
          value?: number
          week: number
        }
        Update: {
          created_at?: string
          detail?: string
          espn_team_id?: number | null
          id?: string
          is_override?: boolean
          kind?: string
          season?: number
          team_name?: string
          value?: number
          week?: number
        }
        Relationships: []
      }
      weekly_recaps: {
        Row: {
          awards: Json
          body: string
          created_at: string
          headline: string
          id: string
          matchup_away: string
          matchup_home: string
          matchup_note: string
          season: number
          week: number
        }
        Insert: {
          awards?: Json
          body?: string
          created_at?: string
          headline?: string
          id?: string
          matchup_away?: string
          matchup_home?: string
          matchup_note?: string
          season: number
          week: number
        }
        Update: {
          awards?: Json
          body?: string
          created_at?: string
          headline?: string
          id?: string
          matchup_away?: string
          matchup_home?: string
          matchup_note?: string
          season?: number
          week?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "commish" | "member"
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
      app_role: ["commish", "member"],
    },
  },
} as const
