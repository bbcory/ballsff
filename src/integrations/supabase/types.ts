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
      account_recovery_codes: {
        Row: {
          code_hash: string
          created_at: string
          failed_attempts: number
          locked_until: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          failed_attempts?: number
          locked_until?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          failed_attempts?: number
          locked_until?: string | null
          user_id?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          body: string
          created_at: string
          id: string
          league_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          league_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          league_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "announcements_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      app_update_reads: {
        Row: {
          seen_at: string
          update_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          seen_at?: string
          update_id: string
          user_id: string
        }
        Update: {
          seen_at?: string
          update_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_update_reads_update_id_fkey"
            columns: ["update_id"]
            isOneToOne: false
            referencedRelation: "app_updates"
            referencedColumns: ["id"]
          },
        ]
      }
      app_updates: {
        Row: {
          bullets: string[]
          created_at: string
          created_by: string | null
          id: string
          published_at: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bullets?: string[]
          created_at?: string
          created_by?: string | null
          id?: string
          published_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Update: {
          bullets?: string[]
          created_at?: string
          created_by?: string | null
          id?: string
          published_at?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      attendance: {
        Row: {
          away_code: string
          away_color: string
          away_logo: string
          away_score: number | null
          away_team: string
          competition: string
          created_at: string
          game_date: string
          game_id: string | null
          home_code: string
          home_color: string
          home_logo: string
          home_score: number | null
          home_team: string
          id: string
          leaders: NonNullable<Json>
          note: string | null
          photo_path: string | null
          seat: string | null
          side: string
          sport: string
          stage: string
          status: string
          updated_at: string
          user_id: string
          venue: string
        }
        ComputedFields: never
        Insert: {
          away_code?: string
          away_color?: string
          away_logo?: string
          away_score?: number | null
          away_team: string
          competition?: string
          created_at?: string
          game_date: string
          game_id?: string | null
          home_code?: string
          home_color?: string
          home_logo?: string
          home_score?: number | null
          home_team: string
          id?: string
          leaders?: NonNullable<Json>
          note?: string | null
          photo_path?: string | null
          seat?: string | null
          side?: string
          sport: string
          stage?: string
          status?: string
          updated_at?: string
          user_id: string
          venue?: string
        }
        Update: {
          away_code?: string
          away_color?: string
          away_logo?: string
          away_score?: number | null
          away_team?: string
          competition?: string
          created_at?: string
          game_date?: string
          game_id?: string | null
          home_code?: string
          home_color?: string
          home_logo?: string
          home_score?: number | null
          home_team?: string
          id?: string
          leaders?: NonNullable<Json>
          note?: string | null
          photo_path?: string | null
          seat?: string | null
          side?: string
          sport?: string
          stage?: string
          status?: string
          updated_at?: string
          user_id?: string
          venue?: string
        }
        Relationships: []
      }
      auto_recaps: {
        Row: {
          data: NonNullable<Json>
          generated_at: string
          headline: string
          id: string
          league_id: string
          season: number
          summary: string
          week: number
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          generated_at?: string
          headline?: string
          id?: string
          league_id: string
          season: number
          summary?: string
          week: number
        }
        Update: {
          data?: NonNullable<Json>
          generated_at?: string
          headline?: string
          id?: string
          league_id?: string
          season?: number
          summary?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "auto_recaps_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      badge_catalog: {
        Row: {
          active: boolean
          description: string
          goal: number
          hint: string
          icon: string
          name: string
          slug: string
          sort_order: number
          source: string
          tier: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          description: string
          goal?: number
          hint?: string
          icon?: string
          name: string
          slug: string
          sort_order?: number
          source: string
          tier: string
        }
        Update: {
          active?: boolean
          description?: string
          goal?: number
          hint?: string
          icon?: string
          name?: string
          slug?: string
          sort_order?: number
          source?: string
          tier?: string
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
        ComputedFields: never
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
      badge_progress: {
        Row: {
          badge_slug: string
          updated_at: string
          user_id: string
          value: number
        }
        ComputedFields: never
        Insert: {
          badge_slug: string
          updated_at?: string
          user_id: string
          value?: number
        }
        Update: {
          badge_slug?: string
          updated_at?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "badge_progress_badge_slug_fkey"
            columns: ["badge_slug"]
            isOneToOne: false
            referencedRelation: "badge_catalog"
            referencedColumns: ["slug"]
          },
        ]
      }
      baller_chats: {
        Row: {
          created_at: string
          id: string
          league_id: string | null
          pinned: boolean
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id?: string | null
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string | null
          pinned?: boolean
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      baller_messages: {
        Row: {
          action_status: string | null
          answer: Json | null
          body: string
          chat_id: string
          cost_micros: number
          created_at: string
          id: string
          mode: string
          rating: number | null
          role: string
          tokens_in: number
          tokens_out: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_status?: string | null
          answer?: Json | null
          body?: string
          chat_id: string
          cost_micros?: number
          created_at?: string
          id?: string
          mode?: string
          rating?: number | null
          role: string
          tokens_in?: number
          tokens_out?: number
          user_id: string
        }
        Update: {
          action_status?: string | null
          answer?: Json | null
          body?: string
          chat_id?: string
          cost_micros?: number
          created_at?: string
          id?: string
          mode?: string
          rating?: number | null
          role?: string
          tokens_in?: number
          tokens_out?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "baller_messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "baller_chats"
            referencedColumns: ["id"]
          },
        ]
      }
      baller_spend: {
        Row: {
          alerted_at: number
          cost_micros: number
          deep: number
          month: string
          quick: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alerted_at?: number
          cost_micros?: number
          deep?: number
          month: string
          quick?: number
          updated_at?: string
        }
        Update: {
          alerted_at?: number
          cost_micros?: number
          deep?: number
          month?: string
          quick?: number
          updated_at?: string
        }
        Relationships: []
      }
      baller_usage: {
        Row: {
          day: string
          deep: number
          quick: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          deep?: number
          quick?: number
          user_id: string
        }
        Update: {
          day?: string
          deep?: number
          quick?: number
          user_id?: string
        }
        Relationships: []
      }
      bb_backfill_state: {
        Row: {
          cursor_date: string
          days_done: number
          end_date: string
          games_done: number
          graded: number
          last_error: string
          sport: string
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cursor_date: string
          days_done?: number
          end_date: string
          games_done?: number
          graded?: number
          last_error?: string
          sport: string
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          cursor_date?: string
          days_done?: number
          end_date?: string
          games_done?: number
          graded?: number
          last_error?: string
          sport?: string
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      blocked_users: {
        Row: {
          blocked_user_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_user_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          blocked_user_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      bracket_entries: {
        Row: {
          complete: boolean
          correct: number
          decided: number
          event_id: string
          id: string
          max_possible: number
          name: string
          picks: NonNullable<Json>
          rank: number | null
          score: number
          submitted_at: string
          tiebreak: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          complete?: boolean
          correct?: number
          decided?: number
          event_id: string
          id?: string
          max_possible?: number
          name?: string
          picks?: NonNullable<Json>
          rank?: number | null
          score?: number
          submitted_at?: string
          tiebreak?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          complete?: boolean
          correct?: number
          decided?: number
          event_id?: string
          id?: string
          max_possible?: number
          name?: string
          picks?: NonNullable<Json>
          rank?: number | null
          score?: number
          submitted_at?: string
          tiebreak?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bracket_entries_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "bracket_events"
            referencedColumns: ["id"]
          },
        ]
      }
      bracket_events: {
        Row: {
          created_at: string
          entries_count: number
          id: string
          kind: string
          lock_at: string | null
          manual_results: NonNullable<Json>
          name: string
          promo: boolean
          refreshed_at: string | null
          results: NonNullable<Json>
          season: number
          slug: string
          sport: string
          status: string
          structure: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entries_count?: number
          id?: string
          kind?: string
          lock_at?: string | null
          manual_results?: NonNullable<Json>
          name: string
          promo?: boolean
          refreshed_at?: string | null
          results?: NonNullable<Json>
          season: number
          slug: string
          sport: string
          status?: string
          structure?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          entries_count?: number
          id?: string
          kind?: string
          lock_at?: string | null
          manual_results?: NonNullable<Json>
          name?: string
          promo?: boolean
          refreshed_at?: string | null
          results?: NonNullable<Json>
          season?: number
          slug?: string
          sport?: string
          status?: string
          structure?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      breakout_calls: {
        Row: {
          ceiling_rank: number
          ceiling_rate: number
          confidence: number
          created_at: string
          id: string
          mode: string
          name: string
          now_rank: number
          player_id: string
          pos: string
          rate_at_call: number
          score: number
          season: number
          sport: string
          team: string | null
          tier: string
          week: number
        }
        ComputedFields: never
        Insert: {
          ceiling_rank: number
          ceiling_rate: number
          confidence: number
          created_at?: string
          id?: string
          mode: string
          name: string
          now_rank: number
          player_id: string
          pos: string
          rate_at_call: number
          score: number
          season: number
          sport: string
          team?: string | null
          tier: string
          week: number
        }
        Update: {
          ceiling_rank?: number
          ceiling_rate?: number
          confidence?: number
          created_at?: string
          id?: string
          mode?: string
          name?: string
          now_rank?: number
          player_id?: string
          pos?: string
          rate_at_call?: number
          score?: number
          season?: number
          sport?: string
          team?: string | null
          tier?: string
          week?: number
        }
        Relationships: []
      }
      card_drop_runs: {
        Row: {
          created_at: string
          dropped: number
          game_date: string
          sport: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dropped?: number
          game_date: string
          sport: string
        }
        Update: {
          created_at?: string
          dropped?: number
          game_date?: string
          sport?: string
        }
        Relationships: []
      }
      card_moments: {
        Row: {
          athlete_id: string
          athlete_name: string
          bb_score: number
          claimed: number
          closes_at: string
          copies: number
          created_at: string
          external_game_id: string
          final_score: string
          game_date: string
          headline: string
          id: string
          milestone: string
          opens_at: string
          opponent_code: string
          owners_until: string
          pack_copies: number
          pack_pulled: number
          position: string
          price: number
          rarity: string
          season: string
          sport: string
          stat_line: NonNullable<Json>
          team_code: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          athlete_name?: string
          bb_score?: number
          claimed?: number
          closes_at: string
          copies?: number
          created_at?: string
          external_game_id: string
          final_score?: string
          game_date: string
          headline?: string
          id?: string
          milestone?: string
          opens_at?: string
          opponent_code?: string
          owners_until: string
          pack_copies?: number
          pack_pulled?: number
          position?: string
          price: number
          rarity: string
          season?: string
          sport: string
          stat_line?: NonNullable<Json>
          team_code?: string
        }
        Update: {
          athlete_id?: string
          athlete_name?: string
          bb_score?: number
          claimed?: number
          closes_at?: string
          copies?: number
          created_at?: string
          external_game_id?: string
          final_score?: string
          game_date?: string
          headline?: string
          id?: string
          milestone?: string
          opens_at?: string
          opponent_code?: string
          owners_until?: string
          pack_copies?: number
          pack_pulled?: number
          position?: string
          price?: number
          rarity?: string
          season?: string
          sport?: string
          stat_line?: NonNullable<Json>
          team_code?: string
        }
        Relationships: []
      }
      card_odds_boosts: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string | null
          floor_finish: string | null
          free_per_day: number | null
          insert_boost: number
          luck: number
          note: string
          pack_types: string[]
          packs_left: number | null
          packs_used: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          floor_finish?: string | null
          free_per_day?: number | null
          insert_boost?: number
          luck?: number
          note?: string
          pack_types?: string[]
          packs_left?: number | null
          packs_used?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          floor_finish?: string | null
          free_per_day?: number | null
          insert_boost?: number
          luck?: number
          note?: string
          pack_types?: string[]
          packs_left?: number | null
          packs_used?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      card_players: {
        Row: {
          athlete_id: string
          jersey: string
          minted: number
          name: string
          position: string
          sport: string
          team_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          jersey?: string
          minted?: number
          name?: string
          position?: string
          sport: string
          team_code?: string
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          jersey?: string
          minted?: number
          name?: string
          position?: string
          sport?: string
          team_code?: string
          updated_at?: string
        }
        Relationships: []
      }
      card_sets: {
        Row: {
          approved: boolean
          color: string
          created_at: string
          design: string
          ends_on: string
          id: string
          legacy: boolean
          name: string
          number: number
          starts_on: string
          tagline: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          color?: string
          created_at?: string
          design: string
          ends_on: string
          id: string
          legacy?: boolean
          name: string
          number: number
          starts_on: string
          tagline?: string
          updated_at?: string
        }
        Update: {
          approved?: boolean
          color?: string
          created_at?: string
          design?: string
          ends_on?: string
          id?: string
          legacy?: boolean
          name?: string
          number?: number
          starts_on?: string
          tagline?: string
          updated_at?: string
        }
        Relationships: []
      }
      card_settings: {
        Row: {
          bonus_free_used: boolean
          free_card_used: boolean
          hide_pulls: boolean
          intro_seen_at: string | null
          locker_public: boolean
          packs_since_foil: number
          packs_since_gold: number
          set_points: number
          showcase: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bonus_free_used?: boolean
          free_card_used?: boolean
          hide_pulls?: boolean
          intro_seen_at?: string | null
          locker_public?: boolean
          packs_since_foil?: number
          packs_since_gold?: number
          set_points?: number
          showcase?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          bonus_free_used?: boolean
          free_card_used?: boolean
          hide_pulls?: boolean
          intro_seen_at?: string | null
          locker_public?: boolean
          packs_since_foil?: number
          packs_since_gold?: number
          set_points?: number
          showcase?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      card_trade_items: {
        Row: {
          card_id: string
          id: string
          print_id: string
          serial: number | null
          side: string
          trade_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          id?: string
          print_id: string
          serial?: number | null
          side: string
          trade_id: string
        }
        Update: {
          card_id?: string
          id?: string
          print_id?: string
          serial?: number | null
          side?: string
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_trade_items_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "card_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      card_trade_listings: {
        Row: {
          card_ids: string[]
          created_at: string
          expires_at: string | null
          id: string
          note: string
          status: string
          user_id: string
          wants: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          card_ids?: string[]
          created_at?: string
          expires_at?: string | null
          id?: string
          note?: string
          status?: string
          user_id: string
          wants?: NonNullable<Json>
        }
        Update: {
          card_ids?: string[]
          created_at?: string
          expires_at?: string | null
          id?: string
          note?: string
          status?: string
          user_id?: string
          wants?: NonNullable<Json>
        }
        Relationships: []
      }
      card_trades: {
        Row: {
          created_at: string
          expires_at: string | null
          from_user: string
          id: string
          listing_id: string | null
          note: string
          parent_id: string | null
          responded_at: string | null
          reversed_by: string | null
          status: string
          to_user: string
          value_from: number
          value_to: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          from_user: string
          id?: string
          listing_id?: string | null
          note?: string
          parent_id?: string | null
          responded_at?: string | null
          reversed_by?: string | null
          status?: string
          to_user: string
          value_from?: number
          value_to?: number
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          from_user?: string
          id?: string
          listing_id?: string | null
          note?: string
          parent_id?: string | null
          responded_at?: string | null
          reversed_by?: string | null
          status?: string
          to_user?: string
          value_from?: number
          value_to?: number
        }
        Relationships: [
          {
            foreignKeyName: "card_trades_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "card_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      card_wishlist: {
        Row: {
          athlete_id: string
          athlete_name: string
          created_at: string
          id: string
          print_id: string | null
          sport: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          athlete_name?: string
          created_at?: string
          id?: string
          print_id?: string | null
          sport: string
          user_id: string
        }
        Update: {
          athlete_id?: string
          athlete_name?: string
          created_at?: string
          id?: string
          print_id?: string | null
          sport?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_wishlist_print_id_fkey"
            columns: ["print_id"]
            isOneToOne: false
            referencedRelation: "set_prints"
            referencedColumns: ["id"]
          },
        ]
      }
      card_xp_log: {
        Row: {
          bb_score: number
          boosts: string[]
          card_id: string
          created_at: string
          external_game_id: string
          game_date: string
          milestone: string
          season: string
          sport: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          bb_score?: number
          boosts?: string[]
          card_id: string
          created_at?: string
          external_game_id: string
          game_date: string
          milestone?: string
          season?: string
          sport: string
          xp?: number
        }
        Update: {
          bb_score?: number
          boosts?: string[]
          card_id?: string
          created_at?: string
          external_game_id?: string
          game_date?: string
          milestone?: string
          season?: string
          sport?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "card_xp_log_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      career_admin_actions: {
        Row: {
          admin_id: string
          after: Json | null
          applied_at: string | null
          before: Json | null
          career_id: string
          created_at: string
          id: string
          ops: NonNullable<Json>
          slot: number
          sport: string
          summary: string
          undo_ops: Json | null
          undoes: string | null
          undone_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          after?: Json | null
          applied_at?: string | null
          before?: Json | null
          career_id: string
          created_at?: string
          id?: string
          ops: NonNullable<Json>
          slot: number
          sport: string
          summary: string
          undo_ops?: Json | null
          undoes?: string | null
          undone_at?: string | null
          user_id: string
        }
        Update: {
          admin_id?: string
          after?: Json | null
          applied_at?: string | null
          before?: Json | null
          career_id?: string
          created_at?: string
          id?: string
          ops?: NonNullable<Json>
          slot?: number
          sport?: string
          summary?: string
          undo_ops?: Json | null
          undoes?: string | null
          undone_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "career_admin_actions_undoes_fkey"
            columns: ["undoes"]
            isOneToOne: false
            referencedRelation: "career_admin_actions"
            referencedColumns: ["id"]
          },
        ]
      }
      career_builds: {
        Row: {
          build: NonNullable<Json>
          career_id: string
          slot: number
          sport: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          build: NonNullable<Json>
          career_id: string
          slot: number
          sport: string
          updated_at?: string
          user_id: string
        }
        Update: {
          build?: NonNullable<Json>
          career_id?: string
          slot?: number
          sport?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          attachment: Json | null
          body: string
          created_at: string
          display_name: string
          edited_at: string | null
          id: string
          image_path: string | null
          league_id: string | null
          mentions: NonNullable<Json>
          pinned_at: string | null
          pinned_by: string | null
          reply_to_id: string | null
          team_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attachment?: Json | null
          body?: string
          created_at?: string
          display_name?: string
          edited_at?: string | null
          id?: string
          image_path?: string | null
          league_id?: string | null
          mentions?: NonNullable<Json>
          pinned_at?: string | null
          pinned_by?: string | null
          reply_to_id?: string | null
          team_name?: string
          user_id: string
        }
        Update: {
          attachment?: Json | null
          body?: string
          created_at?: string
          display_name?: string
          edited_at?: string | null
          id?: string
          image_path?: string | null
          league_id?: string | null
          mentions?: NonNullable<Json>
          pinned_at?: string | null
          pinned_by?: string | null
          reply_to_id?: string | null
          team_name?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_mutes: {
        Row: {
          created_at: string
          muted_until: string | null
          room_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          muted_until?: string | null
          room_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          muted_until?: string | null
          room_key?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_poll_votes: {
        Row: {
          created_at: string
          message_id: string
          option_index: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          message_id: string
          option_index: number
          user_id: string
        }
        Update: {
          created_at?: string
          message_id?: string
          option_index?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_poll_votes_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_reactions: {
        Row: {
          created_at: string
          display_name: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_reads: {
        Row: {
          last_seen_at: string
          room_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_seen_at?: string
          room_key: string
          user_id: string
        }
        Update: {
          last_seen_at?: string
          room_key?: string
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
        ComputedFields: never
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
      client_errors: {
        Row: {
          count: number
          day: string
          fingerprint: string
          first_seen: string
          id: string
          last_seen: string
          message: string
          route: string
          stack: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          count?: number
          day: string
          fingerprint: string
          first_seen?: string
          id?: string
          last_seen?: string
          message: string
          route?: string
          stack?: string | null
          user_agent?: string | null
        }
        Update: {
          count?: number
          day?: string
          fingerprint?: string
          first_seen?: string
          id?: string
          last_seen?: string
          message?: string
          route?: string
          stack?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      college_schools: {
        Row: {
          code: string
          conference: string
          division: string
          id: string
          logo_url: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          conference: string
          division?: string
          id: string
          logo_url?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          conference?: string
          division?: string
          id?: string
          logo_url?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      content_calendar: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          assignee: string | null
          caption: string
          config: Json | null
          created_at: string
          day: string
          error: string | null
          id: string
          image_path: string | null
          kind: string
          lane: string
          look: string
          notes: string
          platform: string
          post_at: string
          post_time: string
          post_url: string | null
          posted_at: string | null
          posted_by: string | null
          reminded_at: string | null
          slot: number
          sport: string
          status: string
          title: string
          updated_at: string
          why: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          assignee?: string | null
          caption?: string
          config?: Json | null
          created_at?: string
          day: string
          error?: string | null
          id?: string
          image_path?: string | null
          kind: string
          lane?: string
          look?: string
          notes?: string
          platform: string
          post_at: string
          post_time: string
          post_url?: string | null
          posted_at?: string | null
          posted_by?: string | null
          reminded_at?: string | null
          slot: number
          sport?: string
          status?: string
          title?: string
          updated_at?: string
          why?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          assignee?: string | null
          caption?: string
          config?: Json | null
          created_at?: string
          day?: string
          error?: string | null
          id?: string
          image_path?: string | null
          kind?: string
          lane?: string
          look?: string
          notes?: string
          platform?: string
          post_at?: string
          post_time?: string
          post_url?: string | null
          posted_at?: string | null
          posted_by?: string | null
          reminded_at?: string | null
          slot?: number
          sport?: string
          status?: string
          title?: string
          updated_at?: string
          why?: string
        }
        Relationships: []
      }
      content_reports: {
        Row: {
          body_snapshot: string | null
          created_at: string
          id: string
          league_id: string | null
          message_id: string | null
          message_kind: string
          note: string | null
          reason: string
          reported_user_id: string | null
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          body_snapshot?: string | null
          created_at?: string
          id?: string
          league_id?: string | null
          message_id?: string | null
          message_kind?: string
          note?: string | null
          reason: string
          reported_user_id?: string | null
          reporter_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          body_snapshot?: string | null
          created_at?: string
          id?: string
          league_id?: string | null
          message_id?: string | null
          message_kind?: string
          note?: string | null
          reason?: string
          reported_user_id?: string | null
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: []
      }
      creator_content: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          id: string
          owner_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          created_at?: string
          id?: string
          owner_id?: string | null
          title: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          owner_id?: string | null
          title?: string
        }
        Relationships: []
      }
      creator_rankings_boards: {
        Row: {
          creator_id: string
          entries: NonNullable<Json>
          feedback: string
          id: string
          kind: string
          preset: string
          revision: number
          season: number
          sport: string
          status: string
          title: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          creator_id: string
          entries?: NonNullable<Json>
          feedback?: string
          id?: string
          kind: string
          preset: string
          revision?: number
          season: number
          sport?: string
          status?: string
          title: string
          updated_at?: string
          week?: number
        }
        Update: {
          creator_id?: string
          entries?: NonNullable<Json>
          feedback?: string
          id?: string
          kind?: string
          preset?: string
          revision?: number
          season?: number
          sport?: string
          status?: string
          title?: string
          updated_at?: string
          week?: number
        }
        Relationships: []
      }
      creator_rankings_publications: {
        Row: {
          analyst: string
          board_id: string
          creator_id: string
          entries: NonNullable<Json>
          kind: string
          preset: string
          published_at: string
          revision: number
          season: number
          sport: string
          title: string
          week: number
          weight: number
        }
        ComputedFields: never
        Insert: {
          analyst: string
          board_id: string
          creator_id: string
          entries: NonNullable<Json>
          kind: string
          preset: string
          published_at?: string
          revision: number
          season: number
          sport: string
          title: string
          week: number
          weight?: number
        }
        Update: {
          analyst?: string
          board_id?: string
          creator_id?: string
          entries?: NonNullable<Json>
          kind?: string
          preset?: string
          published_at?: string
          revision?: number
          season?: number
          sport?: string
          title?: string
          week?: number
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "creator_rankings_publications_board_id_fkey"
            columns: ["board_id"]
            isOneToOne: true
            referencedRelation: "creator_rankings_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_writer: {
        Row: {
          banned: string[]
          phrases: string[]
          takes: string[]
          tone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          banned?: string[]
          phrases?: string[]
          takes?: string[]
          tone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          banned?: string[]
          phrases?: string[]
          takes?: string[]
          tone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_lineups: {
        Row: {
          id: string
          league_id: string
          lineup_date: string
          player_id: string
          slot: string
          slot_index: number
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          league_id: string
          lineup_date: string
          player_id: string
          slot: string
          slot_index?: number
          team_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          league_id?: string
          lineup_date?: string
          player_id?: string
          slot?: string
          slot_index?: number
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_lineups_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_lineups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_pick_entries: {
        Row: {
          created_at: string
          game_date: string
          id: string
          scored_at: string | null
          sport: string
          total_score: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_date: string
          id?: string
          scored_at?: string | null
          sport: string
          total_score?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          game_date?: string
          id?: string
          scored_at?: string | null
          sport?: string
          total_score?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_pick_selections: {
        Row: {
          athlete_id: string
          athlete_name: string
          bb_score: number | null
          created_at: string
          entry_id: string
          external_game_id: string
          id: string
          position: string
          start_time: string | null
          team_code: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          athlete_name?: string
          bb_score?: number | null
          created_at?: string
          entry_id: string
          external_game_id?: string
          id?: string
          position?: string
          start_time?: string | null
          team_code?: string
        }
        Update: {
          athlete_id?: string
          athlete_name?: string
          bb_score?: number | null
          created_at?: string
          entry_id?: string
          external_game_id?: string
          id?: string
          position?: string
          start_time?: string | null
          team_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_pick_selections_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "daily_pick_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_projection_log: {
        Row: {
          actual: number | null
          base: number | null
          created_at: string
          game_date: string
          graded_at: string | null
          played: boolean | null
          player_id: string
          pos_group: string
          proj: number
          sport: string
        }
        ComputedFields: never
        Insert: {
          actual?: number | null
          base?: number | null
          created_at?: string
          game_date: string
          graded_at?: string | null
          played?: boolean | null
          player_id: string
          pos_group?: string
          proj: number
          sport: string
        }
        Update: {
          actual?: number | null
          base?: number | null
          created_at?: string
          game_date?: string
          graded_at?: string | null
          played?: boolean | null
          player_id?: string
          pos_group?: string
          proj?: number
          sport?: string
        }
        Relationships: []
      }
      daily_rank_board: {
        Row: {
          player_id: string
          rank: number
          sport: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          player_id: string
          rank: number
          sport: string
          updated_at?: string
        }
        Update: {
          player_id?: string
          rank?: number
          sport?: string
          updated_at?: string
        }
        Relationships: []
      }
      data_source_runs: {
        Row: {
          note: string
          ran_at: string
          rows: number
          source: string
          used_fallback: boolean
        }
        ComputedFields: never
        Insert: {
          note?: string
          ran_at?: string
          rows?: number
          source: string
          used_fallback?: boolean
        }
        Update: {
          note?: string
          ran_at?: string
          rows?: number
          source?: string
          used_fallback?: boolean
        }
        Relationships: []
      }
      discord_posts: {
        Row: {
          channel: string
          created_at: string
          key: string
          message_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel: string
          created_at?: string
          key: string
          message_id?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          key?: string
          message_id?: string | null
        }
        Relationships: []
      }
      dm_messages: {
        Row: {
          attachment: Json | null
          body: string
          created_at: string
          display_name: string
          edited_at: string | null
          id: string
          image_path: string | null
          reply_to_id: string | null
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attachment?: Json | null
          body?: string
          created_at?: string
          display_name?: string
          edited_at?: string | null
          id?: string
          image_path?: string | null
          reply_to_id?: string | null
          thread_id: string
          user_id: string
        }
        Update: {
          attachment?: Json | null
          body?: string
          created_at?: string
          display_name?: string
          edited_at?: string | null
          id?: string
          image_path?: string | null
          reply_to_id?: string | null
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_messages_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "dm_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dm_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "dm_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_participants: {
        Row: {
          added_by: string | null
          created_at: string
          hidden_at: string | null
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          hidden_at?: string | null
          thread_id: string
          user_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          hidden_at?: string | null
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_participants_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "dm_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_reactions: {
        Row: {
          created_at: string
          display_name: string
          emoji: string
          id: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          emoji: string
          id?: string
          message_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          emoji?: string
          id?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dm_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "dm_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      dm_threads: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          last_message_at: string
          name: string | null
          user_high: string | null
          user_low: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          last_message_at?: string
          name?: string | null
          user_high?: string | null
          user_low?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          last_message_at?: string
          name?: string | null
          user_high?: string | null
          user_low?: string | null
        }
        Relationships: []
      }
      draft_auctions: {
        Row: {
          bid_seconds: number
          budget: number
          draft_id: string
          high_bid: number | null
          high_team_id: string | null
          league_id: string
          lot_no: number
          player_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bid_seconds?: number
          budget?: number
          draft_id: string
          high_bid?: number | null
          high_team_id?: string | null
          league_id: string
          lot_no?: number
          player_id?: string | null
          updated_at?: string
        }
        Update: {
          bid_seconds?: number
          budget?: number
          draft_id?: string
          high_bid?: number | null
          high_team_id?: string | null
          league_id?: string
          lot_no?: number
          player_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "draft_auctions_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: true
            referencedRelation: "drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draft_auctions_high_team_id_fkey"
            columns: ["high_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draft_auctions_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      draft_order_reveals: {
        Row: {
          created_at: string
          created_by: string | null
          entries: NonNullable<Json>
          id: string
          kind: string
          league_id: string
          method: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          entries?: NonNullable<Json>
          id?: string
          kind?: string
          league_id: string
          method?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          entries?: NonNullable<Json>
          id?: string
          kind?: string
          league_id?: string
          method?: string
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
        ComputedFields: never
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
      draft_picks_v2: {
        Row: {
          draft_id: string
          forced_by_commissioner: boolean
          id: string
          is_autopick: boolean
          league_id: string
          overall_pick: number
          pick_in_round: number
          picked_at: string | null
          player_id: string | null
          price: number | null
          round: number
          team_id: string
        }
        ComputedFields: never
        Insert: {
          draft_id: string
          forced_by_commissioner?: boolean
          id?: string
          is_autopick?: boolean
          league_id: string
          overall_pick: number
          pick_in_round: number
          picked_at?: string | null
          player_id?: string | null
          price?: number | null
          round: number
          team_id: string
        }
        Update: {
          draft_id?: string
          forced_by_commissioner?: boolean
          id?: string
          is_autopick?: boolean
          league_id?: string
          overall_pick?: number
          pick_in_round?: number
          picked_at?: string | null
          player_id?: string | null
          price?: number | null
          round?: number
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "draft_picks_v2_draft_id_fkey"
            columns: ["draft_id"]
            isOneToOne: false
            referencedRelation: "drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draft_picks_v2_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draft_picks_v2_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draft_picks_v2_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      draft_prospects: {
        Row: {
          draft_year: number
          espn_id: string | null
          info: NonNullable<Json>
          name: string
          position: string
          rank: number
          school: string
          source: string
          sport: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          draft_year: number
          espn_id?: string | null
          info?: NonNullable<Json>
          name: string
          position?: string
          rank: number
          school?: string
          source?: string
          sport: string
          updated_at?: string
        }
        Update: {
          draft_year?: number
          espn_id?: string | null
          info?: NonNullable<Json>
          name?: string
          position?: string
          rank?: number
          school?: string
          source?: string
          sport?: string
          updated_at?: string
        }
        Relationships: []
      }
      draft_queues: {
        Row: {
          id: string
          league_id: string
          player_id: string
          rank: number
          team_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          league_id: string
          player_id: string
          rank?: number
          team_id: string
        }
        Update: {
          id?: string
          league_id?: string
          player_id?: string
          rank?: number
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "draft_queues_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draft_queues_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "draft_queues_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      drafts: {
        Row: {
          completed_at: string | null
          current_overall_pick: number
          current_team_id: string | null
          id: string
          kind: string
          league_id: string
          pick_expires_at: string | null
          rounds: number
          season: number | null
          seconds_per_pick: number
          started_at: string | null
          status: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          current_overall_pick?: number
          current_team_id?: string | null
          id?: string
          kind?: string
          league_id: string
          pick_expires_at?: string | null
          rounds?: number
          season?: number | null
          seconds_per_pick?: number
          started_at?: string | null
          status?: string
          type?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          current_overall_pick?: number
          current_team_id?: string | null
          id?: string
          kind?: string
          league_id?: string
          pick_expires_at?: string | null
          rounds?: number
          season?: number | null
          seconds_per_pick?: number
          started_at?: string | null
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "drafts_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      dynasty_pick_assets: {
        Row: {
          created_at: string
          current_team_id: string
          id: string
          league_id: string
          lineage: NonNullable<Json>
          original_team_id: string
          overall_pick: number | null
          round: number
          season: number
          slot: number | null
          used_player_id: string | null
          voided: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_team_id: string
          id?: string
          league_id: string
          lineage?: NonNullable<Json>
          original_team_id: string
          overall_pick?: number | null
          round: number
          season: number
          slot?: number | null
          used_player_id?: string | null
          voided?: boolean
        }
        Update: {
          created_at?: string
          current_team_id?: string
          id?: string
          league_id?: string
          lineage?: NonNullable<Json>
          original_team_id?: string
          overall_pick?: number | null
          round?: number
          season?: number
          slot?: number | null
          used_player_id?: string | null
          voided?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "dynasty_pick_assets_current_team_id_fkey"
            columns: ["current_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dynasty_pick_assets_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dynasty_pick_assets_original_team_id_fkey"
            columns: ["original_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      dynasty_seasons: {
        Row: {
          league_id: string
          lottery_json: Json | null
          order_json: Json | null
          season: number
          stage: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          league_id: string
          lottery_json?: Json | null
          order_json?: Json | null
          season: number
          stage?: string
          updated_at?: string
        }
        Update: {
          league_id?: string
          lottery_json?: Json | null
          order_json?: Json | null
          season?: number
          stage?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dynasty_seasons_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      dynasty_value_history: {
        Row: {
          day: string
          player_id: string
          sf_value: number
          value: number
        }
        ComputedFields: never
        Insert: {
          day: string
          player_id: string
          sf_value?: number
          value?: number
        }
        Update: {
          day?: string
          player_id?: string
          sf_value?: number
          value?: number
        }
        Relationships: []
      }
      dynasty_values: {
        Row: {
          age: number | null
          name: string | null
          player_id: string
          position: string | null
          sf_value: number
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          age?: number | null
          name?: string | null
          player_id: string
          position?: string | null
          sf_value?: number
          updated_at?: string
          value?: number
        }
        Update: {
          age?: number | null
          name?: string | null
          player_id?: string
          position?: string | null
          sf_value?: number
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      espn_rank_snapshots: {
        Row: {
          created_at: string
          id: string
          ranks: NonNullable<Json>
          snapshot_date: string
          week: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ranks?: NonNullable<Json>
          snapshot_date: string
          week?: number
        }
        Update: {
          created_at?: string
          id?: string
          ranks?: NonNullable<Json>
          snapshot_date?: string
          week?: number
        }
        Relationships: []
      }
      event_snapshots: {
        Row: {
          competition: string
          fetched_at: string
          key: string
          kind: string
          live_count: number
          ok_at: string | null
          payload: Json | null
          rows: number
          sport: string
          state: string
        }
        ComputedFields: never
        Insert: {
          competition?: string
          fetched_at?: string
          key: string
          kind: string
          live_count?: number
          ok_at?: string | null
          payload?: Json | null
          rows?: number
          sport: string
          state?: string
        }
        Update: {
          competition?: string
          fetched_at?: string
          key?: string
          kind?: string
          live_count?: number
          ok_at?: string | null
          payload?: Json | null
          rows?: number
          sport?: string
          state?: string
        }
        Relationships: []
      }
      expansion_picks: {
        Row: {
          created_at: string
          expansion_id: string
          from_team_id: string
          id: string
          pick_no: number
          player_id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expansion_id: string
          from_team_id: string
          id?: string
          pick_no: number
          player_id: string
          team_id: string
        }
        Update: {
          created_at?: string
          expansion_id?: string
          from_team_id?: string
          id?: string
          pick_no?: number
          player_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expansion_picks_expansion_id_fkey"
            columns: ["expansion_id"]
            isOneToOne: false
            referencedRelation: "league_expansions"
            referencedColumns: ["id"]
          },
        ]
      }
      expansion_protections: {
        Row: {
          auto_filled: boolean
          expansion_id: string
          player_ids: string[]
          submitted_at: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          auto_filled?: boolean
          expansion_id: string
          player_ids?: string[]
          submitted_at?: string
          team_id: string
        }
        Update: {
          auto_filled?: boolean
          expansion_id?: string
          player_ids?: string[]
          submitted_at?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expansion_protections_expansion_id_fkey"
            columns: ["expansion_id"]
            isOneToOne: false
            referencedRelation: "league_expansions"
            referencedColumns: ["id"]
          },
        ]
      }
      fantasy_copies: {
        Row: {
          built_at: string
          key: string
          kind: string
          league_id: string
          live: boolean
          payload: NonNullable<Json>
          player_ids: string[]
          read_at: string
          team_id: string | null
          version: number
          week: number | null
        }
        ComputedFields: never
        Insert: {
          built_at?: string
          key: string
          kind: string
          league_id: string
          live?: boolean
          payload: NonNullable<Json>
          player_ids?: string[]
          read_at?: string
          team_id?: string | null
          version?: number
          week?: number | null
        }
        Update: {
          built_at?: string
          key?: string
          kind?: string
          league_id?: string
          live?: boolean
          payload?: NonNullable<Json>
          player_ids?: string[]
          read_at?: string
          team_id?: string | null
          version?: number
          week?: number | null
        }
        Relationships: []
      }
      fantasy_live_signals: {
        Row: {
          at: string
          league_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          league_id: string
        }
        Update: {
          at?: string
          league_id?: string
        }
        Relationships: []
      }
      fantasy_market_roster_cache: {
        Row: {
          fetched_at: string
          players: NonNullable<Json>
          retry_after: string
          source: string
          sport: string
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          players?: NonNullable<Json>
          retry_after?: string
          source?: string
          sport: string
        }
        Update: {
          fetched_at?: string
          players?: NonNullable<Json>
          retry_after?: string
          source?: string
          sport?: string
        }
        Relationships: []
      }
      fantasy_player_games: {
        Row: {
          final: boolean
          game_date: string
          game_id: string
          opp_code: string | null
          player_id: string
          sport: string
          stats: NonNullable<Json>
          team_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          final?: boolean
          game_date: string
          game_id: string
          opp_code?: string | null
          player_id: string
          sport: string
          stats?: NonNullable<Json>
          team_code?: string | null
          updated_at?: string
        }
        Update: {
          final?: boolean
          game_date?: string
          game_id?: string
          opp_code?: string | null
          player_id?: string
          sport?: string
          stats?: NonNullable<Json>
          team_code?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      fantasy_players: {
        Row: {
          active: boolean
          age: number | null
          avg_season: number | null
          experience: number | null
          full_name: string
          games_played: number
          headshot_url: string | null
          id: string
          injury_status: string | null
          intel: NonNullable<Json>
          intel_at: string | null
          jersey: string | null
          positions: string[]
          prior_avg: Json | null
          prior_gp: number | null
          season_avg: NonNullable<Json>
          sport: string
          team_code: string | null
          team_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          age?: number | null
          avg_season?: number | null
          experience?: number | null
          full_name: string
          games_played?: number
          headshot_url?: string | null
          id: string
          injury_status?: string | null
          intel?: NonNullable<Json>
          intel_at?: string | null
          jersey?: string | null
          positions?: string[]
          prior_avg?: Json | null
          prior_gp?: number | null
          season_avg?: NonNullable<Json>
          sport: string
          team_code?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          age?: number | null
          avg_season?: number | null
          experience?: number | null
          full_name?: string
          games_played?: number
          headshot_url?: string | null
          id?: string
          injury_status?: string | null
          intel?: NonNullable<Json>
          intel_at?: string | null
          jersey?: string | null
          positions?: string[]
          prior_avg?: Json | null
          prior_gp?: number | null
          season_avg?: NonNullable<Json>
          sport?: string
          team_code?: string | null
          team_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      fantasy_rosters: {
        Row: {
          acquired_via: string
          created_at: string
          id: string
          league_id: string
          player_id: string
          taxi: boolean
          team_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_via?: string
          created_at?: string
          id?: string
          league_id: string
          player_id: string
          taxi?: boolean
          team_id: string
        }
        Update: {
          acquired_via?: string
          created_at?: string
          id?: string
          league_id?: string
          player_id?: string
          taxi?: boolean
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fantasy_rosters_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fantasy_rosters_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_submissions: {
        Row: {
          admin_notes: string
          admin_reply: string | null
          category: string
          created_at: string
          id: string
          message: string
          metadata: NonNullable<Json>
          priority: string
          rating: number | null
          replied_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          screenshot_path: string | null
          sentiment: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string
          admin_reply?: string | null
          category?: string
          created_at?: string
          id?: string
          message: string
          metadata?: NonNullable<Json>
          priority?: string
          rating?: number | null
          replied_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          screenshot_path?: string | null
          sentiment?: string | null
          status?: string
          user_id: string
        }
        Update: {
          admin_notes?: string
          admin_reply?: string | null
          category?: string
          created_at?: string
          id?: string
          message?: string
          metadata?: NonNullable<Json>
          priority?: string
          rating?: number | null
          replied_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          screenshot_path?: string | null
          sentiment?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      forecast_calls: {
        Row: {
          call: string
          confidence: number
          created_at: string
          depth: string
          id: string
          name: string
          player_id: string
          pos: string
          rate_at_call: number
          rating: number
          season: number
          team: string | null
          week: number
        }
        ComputedFields: never
        Insert: {
          call: string
          confidence?: number
          created_at?: string
          depth?: string
          id?: string
          name: string
          player_id: string
          pos: string
          rate_at_call?: number
          rating?: number
          season: number
          team?: string | null
          week: number
        }
        Update: {
          call?: string
          confidence?: number
          created_at?: string
          depth?: string
          id?: string
          name?: string
          player_id?: string
          pos?: string
          rate_at_call?: number
          rating?: number
          season?: number
          team?: string | null
          week?: number
        }
        Relationships: []
      }
      friendships: {
        Row: {
          created_at: string
          requested_by: string
          responded_at: string | null
          status: string
          user_high: string
          user_low: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          requested_by: string
          responded_at?: string | null
          status?: string
          user_high: string
          user_low: string
        }
        Update: {
          created_at?: string
          requested_by?: string
          responded_at?: string | null
          status?: string
          user_high?: string
          user_low?: string
        }
        Relationships: []
      }
      game_alert_log: {
        Row: {
          attempted_at: string
          attempts: number
          competition: string
          created_at: string
          external_game_id: string
          id: string
          kind: string
          last_error: string | null
          ref: string
          sent_count: number
          sport: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          attempts?: number
          competition?: string
          created_at?: string
          external_game_id: string
          id?: string
          kind: string
          last_error?: string | null
          ref?: string
          sent_count?: number
          sport?: string
          status?: string
        }
        Update: {
          attempted_at?: string
          attempts?: number
          competition?: string
          created_at?: string
          external_game_id?: string
          id?: string
          kind?: string
          last_error?: string | null
          ref?: string
          sent_count?: number
          sport?: string
          status?: string
        }
        Relationships: []
      }
      game_alert_prefs: {
        Row: {
          competition: string
          events: string[]
          external_game_id: string
          id: string
          sport: string
          team_code: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          competition?: string
          events?: string[]
          external_game_id: string
          id?: string
          sport: string
          team_code?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          competition?: string
          events?: string[]
          external_game_id?: string
          id?: string
          sport?: string
          team_code?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      game_conversation_reactions: {
        Row: {
          emoji: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          emoji: string
          message_id: string
          user_id: string
        }
        Update: {
          emoji?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_conversation_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "game_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      game_conversations: {
        Row: {
          body: string
          competition: string
          created_at: string
          game_id: string
          id: string
          reply_to_id: string | null
          sport: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          competition?: string
          created_at?: string
          game_id: string
          id?: string
          reply_to_id?: string | null
          sport: string
          user_id: string
        }
        Update: {
          body?: string
          competition?: string
          created_at?: string
          game_id?: string
          id?: string
          reply_to_id?: string | null
          sport?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_conversations_reply_to_id_fkey"
            columns: ["reply_to_id"]
            isOneToOne: false
            referencedRelation: "game_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      game_follows: {
        Row: {
          competition: string
          created_at: string
          external_game_id: string | null
          id: string
          sport: string
          team_code: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          competition?: string
          created_at?: string
          external_game_id?: string | null
          id?: string
          sport?: string
          team_code?: string | null
          user_id: string
        }
        Update: {
          competition?: string
          created_at?: string
          external_game_id?: string | null
          id?: string
          sport?: string
          team_code?: string | null
          user_id?: string
        }
        Relationships: []
      }
      game_odds: {
        Row: {
          away_team: string
          fetched_at: string
          home_team: string
          implied_away: number | null
          implied_home: number | null
          kickoff: string | null
          season: number
          source: string
          spread_home: number | null
          total: number | null
          week: number
        }
        ComputedFields: never
        Insert: {
          away_team?: string
          fetched_at?: string
          home_team: string
          implied_away?: number | null
          implied_home?: number | null
          kickoff?: string | null
          season: number
          source?: string
          spread_home?: number | null
          total?: number | null
          week: number
        }
        Update: {
          away_team?: string
          fetched_at?: string
          home_team?: string
          implied_away?: number | null
          implied_home?: number | null
          kickoff?: string | null
          season?: number
          source?: string
          spread_home?: number | null
          total?: number | null
          week?: number
        }
        Relationships: []
      }
      game_of_week: {
        Row: {
          home_team_id: string
          league_id: string
          set_by: string | null
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          home_team_id: string
          league_id: string
          set_by?: string | null
          updated_at?: string
          week: number
        }
        Update: {
          home_team_id?: string
          league_id?: string
          set_by?: string | null
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_of_week_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      game_plays: {
        Row: {
          assist_name: string | null
          athlete_id: string | null
          athlete_name: string | null
          athlete_role: string | null
          away_score: number
          clock: string
          competition: string
          coord_x: number | null
          coord_y: number | null
          created_at: string
          down_distance: string | null
          drive_id: string | null
          end_pct: number | null
          external_game_id: string
          home_score: number
          id: string
          is_scoring: boolean
          is_turnover: boolean
          period: number
          period_label: string
          play_type: string
          score_value: number | null
          season: number
          sequence: number
          shooting_play: boolean | null
          shot_distance: number | null
          shot_made: boolean | null
          source: string
          sport: string
          start_pct: number | null
          team: string
          text: string
          wallclock: string | null
          week: number | null
          yard_line: string | null
        }
        ComputedFields: never
        Insert: {
          assist_name?: string | null
          athlete_id?: string | null
          athlete_name?: string | null
          athlete_role?: string | null
          away_score?: number
          clock?: string
          competition?: string
          coord_x?: number | null
          coord_y?: number | null
          created_at?: string
          down_distance?: string | null
          drive_id?: string | null
          end_pct?: number | null
          external_game_id: string
          home_score?: number
          id?: string
          is_scoring?: boolean
          is_turnover?: boolean
          period?: number
          period_label?: string
          play_type?: string
          score_value?: number | null
          season: number
          sequence: number
          shooting_play?: boolean | null
          shot_distance?: number | null
          shot_made?: boolean | null
          source?: string
          sport?: string
          start_pct?: number | null
          team?: string
          text?: string
          wallclock?: string | null
          week?: number | null
          yard_line?: string | null
        }
        Update: {
          assist_name?: string | null
          athlete_id?: string | null
          athlete_name?: string | null
          athlete_role?: string | null
          away_score?: number
          clock?: string
          competition?: string
          coord_x?: number | null
          coord_y?: number | null
          created_at?: string
          down_distance?: string | null
          drive_id?: string | null
          end_pct?: number | null
          external_game_id?: string
          home_score?: number
          id?: string
          is_scoring?: boolean
          is_turnover?: boolean
          period?: number
          period_label?: string
          play_type?: string
          score_value?: number | null
          season?: number
          sequence?: number
          shooting_play?: boolean | null
          shot_distance?: number | null
          shot_made?: boolean | null
          source?: string
          sport?: string
          start_pct?: number | null
          team?: string
          text?: string
          wallclock?: string | null
          week?: number | null
          yard_line?: string | null
        }
        Relationships: []
      }
      game_predictions: {
        Row: {
          created_at: string
          external_game_id: string
          game_date: string
          graded_at: string | null
          id: string
          kind: string
          label: string
          line: number | null
          prop_key: string
          result: string
          selection: string
          sport: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_game_id: string
          game_date: string
          graded_at?: string | null
          id?: string
          kind: string
          label?: string
          line?: number | null
          prop_key?: string
          result?: string
          selection: string
          sport: string
          user_id: string
        }
        Update: {
          created_at?: string
          external_game_id?: string
          game_date?: string
          graded_at?: string | null
          id?: string
          kind?: string
          label?: string
          line?: number | null
          prop_key?: string
          result?: string
          selection?: string
          sport?: string
          user_id?: string
        }
        Relationships: []
      }
      game_watching: {
        Row: {
          competition: string
          expires_at: string
          game_id: string
          sport: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          competition?: string
          expires_at?: string
          game_id: string
          sport: string
          user_id: string
        }
        Update: {
          competition?: string
          expires_at?: string
          game_id?: string
          sport?: string
          user_id?: string
        }
        Relationships: []
      }
      game_weather: {
        Row: {
          fetched_at: string
          home_team: string
          is_dome: boolean
          kickoff: string | null
          precip_pct: number | null
          season: number
          source: string
          temp_f: number | null
          week: number
          wind_mph: number | null
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          home_team: string
          is_dome?: boolean
          kickoff?: string | null
          precip_pct?: number | null
          season: number
          source?: string
          temp_f?: number | null
          week: number
          wind_mph?: number | null
        }
        Update: {
          fetched_at?: string
          home_team?: string
          is_dome?: boolean
          kickoff?: string | null
          precip_pct?: number | null
          season?: number
          source?: string
          temp_f?: number | null
          week?: number
          wind_mph?: number | null
        }
        Relationships: []
      }
      gameday_matches: {
        Row: {
          code: string
          created_at: string
          guest: string | null
          guest_beat: Json | null
          guest_report: Json | null
          guest_team: number | null
          host: string
          host_beat: Json | null
          host_report: Json | null
          host_team: number
          id: string
          mode: string
          moves: Json | null
          paid: Json | null
          rated: boolean
          score: number[] | null
          season: string
          seed: number
          seek: number
          settings: NonNullable<Json>
          sport: string
          started_at: string | null
          status: string
          updated_at: string
          why: string | null
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          guest?: string | null
          guest_beat?: Json | null
          guest_report?: Json | null
          guest_team?: number | null
          host: string
          host_beat?: Json | null
          host_report?: Json | null
          host_team: number
          id?: string
          mode: string
          moves?: Json | null
          paid?: Json | null
          rated?: boolean
          score?: number[] | null
          season: string
          seed: number
          seek?: number
          settings?: NonNullable<Json>
          sport: string
          started_at?: string | null
          status?: string
          updated_at?: string
          why?: string | null
          winner?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          guest?: string | null
          guest_beat?: Json | null
          guest_report?: Json | null
          guest_team?: number | null
          host?: string
          host_beat?: Json | null
          host_report?: Json | null
          host_team?: number
          id?: string
          mode?: string
          moves?: Json | null
          paid?: Json | null
          rated?: boolean
          score?: number[] | null
          season?: string
          seed?: number
          seek?: number
          settings?: NonNullable<Json>
          sport?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          why?: string | null
          winner?: string | null
        }
        Relationships: []
      }
      gameday_ranks: {
        Row: {
          draws: number
          games: number
          losses: number
          need: number
          peak: number
          placed: boolean
          rating: number
          season: string
          sport: string
          streak: number
          updated_at: string
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          draws?: number
          games?: number
          losses?: number
          need?: number
          peak?: number
          placed?: boolean
          rating?: number
          season: string
          sport: string
          streak?: number
          updated_at?: string
          user_id: string
          wins?: number
        }
        Update: {
          draws?: number
          games?: number
          losses?: number
          need?: number
          peak?: number
          placed?: boolean
          rating?: number
          season?: string
          sport?: string
          streak?: number
          updated_at?: string
          user_id?: string
          wins?: number
        }
        Relationships: []
      }
      gameday_results: {
        Row: {
          champion: boolean
          losses: number
          paid: boolean
          place: number
          points: number
          rating: number
          season: string
          sport: string
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          champion?: boolean
          losses?: number
          paid?: boolean
          place: number
          points?: number
          rating: number
          season: string
          sport: string
          user_id: string
          wins?: number
        }
        Update: {
          champion?: boolean
          losses?: number
          paid?: boolean
          place?: number
          points?: number
          rating?: number
          season?: string
          sport?: string
          user_id?: string
          wins?: number
        }
        Relationships: []
      }
      gameday_seasons: {
        Row: {
          champion: string | null
          done: boolean
          players: number
          preseason: boolean
          season: string
          sport: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          champion?: string | null
          done?: boolean
          players?: number
          preseason?: boolean
          season: string
          sport: string
          started_at?: string
        }
        Update: {
          champion?: string | null
          done?: boolean
          players?: number
          preseason?: boolean
          season?: string
          sport?: string
          started_at?: string
        }
        Relationships: []
      }
      games_duels: {
        Row: {
          a_user: string
          actions: NonNullable<Json>
          b_user: string | null
          code: string
          created_at: string
          id: string
          league_id: string | null
          move_count: number
          open_match: boolean
          pack_version: number
          ranked: boolean
          result: Json | null
          seed: number
          sport: string
          status: string
          updated_at: string
          version: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          a_user: string
          actions?: NonNullable<Json>
          b_user?: string | null
          code: string
          created_at?: string
          id?: string
          league_id?: string | null
          move_count?: number
          open_match?: boolean
          pack_version?: number
          ranked?: boolean
          result?: Json | null
          seed: number
          sport: string
          status?: string
          updated_at?: string
          version: string
          winner?: string | null
        }
        Update: {
          a_user?: string
          actions?: NonNullable<Json>
          b_user?: string | null
          code?: string
          created_at?: string
          id?: string
          league_id?: string | null
          move_count?: number
          open_match?: boolean
          pack_version?: number
          ranked?: boolean
          result?: Json | null
          seed?: number
          sport?: string
          status?: string
          updated_at?: string
          version?: string
          winner?: string | null
        }
        Relationships: []
      }
      games_grid_answers: {
        Row: {
          cell: number
          day: string
          n: number
          pack_version: number
          player: number
          sport: string
        }
        ComputedFields: never
        Insert: {
          cell: number
          day: string
          n?: number
          pack_version: number
          player: number
          sport: string
        }
        Update: {
          cell?: number
          day?: string
          n?: number
          pack_version?: number
          player?: number
          sport?: string
        }
        Relationships: []
      }
      games_ladder: {
        Row: {
          peak: number
          played: number
          rating: number
          season: string
          season_played: number
          updated_at: string
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          peak?: number
          played?: number
          rating?: number
          season: string
          season_played?: number
          updated_at?: string
          user_id: string
          wins?: number
        }
        Update: {
          peak?: number
          played?: number
          rating?: number
          season?: string
          season_played?: number
          updated_at?: string
          user_id?: string
          wins?: number
        }
        Relationships: []
      }
      games_progress: {
        Row: {
          badges: string[]
          best_streak: number
          duel_wins: number
          last_day: string | null
          perfect: NonNullable<Json>
          recent: NonNullable<Json>
          sound: boolean
          streak: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badges?: string[]
          best_streak?: number
          duel_wins?: number
          last_day?: string | null
          perfect?: NonNullable<Json>
          recent?: NonNullable<Json>
          sound?: boolean
          streak?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          badges?: string[]
          best_streak?: number
          duel_wins?: number
          last_day?: string | null
          perfect?: NonNullable<Json>
          recent?: NonNullable<Json>
          sound?: boolean
          streak?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      games_rooms: {
        Row: {
          actions: NonNullable<Json>
          code: string
          config: NonNullable<Json>
          created_at: string
          host: string
          id: string
          invited: string[]
          kind: string
          max_players: number
          move_count: number
          open_match: boolean
          players: string[]
          rematch_id: string | null
          rematch_of: string | null
          result: Json | null
          seed: number
          sport: string
          started_at: string | null
          status: string
          updated_at: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          actions?: NonNullable<Json>
          code: string
          config?: NonNullable<Json>
          created_at?: string
          host: string
          id?: string
          invited?: string[]
          kind: string
          max_players?: number
          move_count?: number
          open_match?: boolean
          players?: string[]
          rematch_id?: string | null
          rematch_of?: string | null
          result?: Json | null
          seed: number
          sport: string
          started_at?: string | null
          status?: string
          updated_at?: string
          winner?: string | null
        }
        Update: {
          actions?: NonNullable<Json>
          code?: string
          config?: NonNullable<Json>
          created_at?: string
          host?: string
          id?: string
          invited?: string[]
          kind?: string
          max_players?: number
          move_count?: number
          open_match?: boolean
          players?: string[]
          rematch_id?: string | null
          rematch_of?: string | null
          result?: Json | null
          seed?: number
          sport?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          winner?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "games_rooms_rematch_of_fkey"
            columns: ["rematch_of"]
            isOneToOne: false
            referencedRelation: "games_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      games_runs: {
        Row: {
          created_at: string
          day: string
          detail: NonNullable<Json>
          finished_at: string | null
          game: string
          id: string
          line: string
          mode: string
          pack_version: number
          points: number
          score: number
          seed: number
          sport: string
          status: string
          submission: Json | null
          user_id: string
          variant: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          detail?: NonNullable<Json>
          finished_at?: string | null
          game: string
          id?: string
          line?: string
          mode?: string
          pack_version?: number
          points?: number
          score?: number
          seed: number
          sport: string
          status?: string
          submission?: Json | null
          user_id: string
          variant?: string
        }
        Update: {
          created_at?: string
          day?: string
          detail?: NonNullable<Json>
          finished_at?: string | null
          game?: string
          id?: string
          line?: string
          mode?: string
          pack_version?: number
          points?: number
          score?: number
          seed?: number
          sport?: string
          status?: string
          submission?: Json | null
          user_id?: string
          variant?: string
        }
        Relationships: []
      }
      games_spin_scores: {
        Row: {
          best: number
          created_at: string
          grade: string
          id: string
          picks: NonNullable<Json>
          seed: number
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          best: number
          created_at?: string
          grade: string
          id?: string
          picks?: NonNullable<Json>
          seed: number
          total: number
          user_id: string
        }
        Update: {
          best?: number
          created_at?: string
          grade?: string
          id?: string
          picks?: NonNullable<Json>
          seed?: number
          total?: number
          user_id?: string
        }
        Relationships: []
      }
      graded_games: {
        Row: {
          competition: string
          game_id: string
          graded_at: string
          play_count: number
          sport: string
        }
        ComputedFields: never
        Insert: {
          competition?: string
          game_id: string
          graded_at?: string
          play_count?: number
          sport: string
        }
        Update: {
          competition?: string
          game_id?: string
          graded_at?: string
          play_count?: number
          sport?: string
        }
        Relationships: []
      }
      history_entries: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          league_id: string | null
          season_year: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          league_id?: string | null
          season_year?: number | null
          title: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          league_id?: string | null
          season_year?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "history_entries_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      hoop_ladder: {
        Row: {
          losses: number
          rating: number
          updated_at: string
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          losses?: number
          rating?: number
          updated_at?: string
          user_id: string
          wins?: number
        }
        Update: {
          losses?: number
          rating?: number
          updated_at?: string
          user_id?: string
          wins?: number
        }
        Relationships: []
      }
      hoop_matches: {
        Row: {
          code: string
          created_at: string
          guest: string | null
          guest_team: number | null
          host: string
          host_team: number
          id: string
          open_match: boolean
          quarter: number
          ranked: boolean
          rated: boolean
          reports: NonNullable<Json>
          score: number[] | null
          seed: number
          started_at: string | null
          status: string
          updated_at: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          guest?: string | null
          guest_team?: number | null
          host: string
          host_team: number
          id?: string
          open_match?: boolean
          quarter?: number
          ranked?: boolean
          rated?: boolean
          reports?: NonNullable<Json>
          score?: number[] | null
          seed: number
          started_at?: string | null
          status?: string
          updated_at?: string
          winner?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          guest?: string | null
          guest_team?: number | null
          host?: string
          host_team?: number
          id?: string
          open_match?: boolean
          quarter?: number
          ranked?: boolean
          rated?: boolean
          reports?: NonNullable<Json>
          score?: number[] | null
          seed?: number
          started_at?: string | null
          status?: string
          updated_at?: string
          winner?: string | null
        }
        Relationships: []
      }
      hoops_alert_log: {
        Row: {
          created_at: string
          key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
        }
        Update: {
          created_at?: string
          key?: string
        }
        Relationships: []
      }
      hoops_draft_picks: {
        Row: {
          created_at: string
          id: string
          league_id: string
          original_team: string
          owner_team: string
          round: number
          season: number
          used: boolean
          used_player_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id: string
          original_team: string
          owner_team: string
          round: number
          season: number
          used?: boolean
          used_player_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string
          original_team?: string
          owner_team?: string
          round?: number
          season?: number
          used?: boolean
          used_player_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hoops_draft_picks_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      hoops_game_times: {
        Row: {
          away_code: string
          game_date: string
          game_id: string
          home_code: string
          probables: string[]
          sport: string
          starts_at: string
          state: string
        }
        ComputedFields: never
        Insert: {
          away_code: string
          game_date: string
          game_id: string
          home_code: string
          probables?: string[]
          sport?: string
          starts_at: string
          state?: string
        }
        Update: {
          away_code?: string
          game_date?: string
          game_id?: string
          home_code?: string
          probables?: string[]
          sport?: string
          starts_at?: string
          state?: string
        }
        Relationships: []
      }
      hoops_leagues: {
        Row: {
          current_pick: number
          draft_kind: string
          draft_order: string[]
          league_id: string
          max_adds_week: number | null
          max_games_week: number | null
          max_starts_week: number | null
          paused: boolean
          pick_expires_at: string | null
          playoff_teams: number
          queues: NonNullable<Json>
          rookie_pick_ids: string[]
          rounds: number
          season: number
          season_start: string | null
          seconds_per_pick: number
          status: string
          updated_at: string
          weeks: number
        }
        ComputedFields: never
        Insert: {
          current_pick?: number
          draft_kind?: string
          draft_order?: string[]
          league_id: string
          max_adds_week?: number | null
          max_games_week?: number | null
          max_starts_week?: number | null
          paused?: boolean
          pick_expires_at?: string | null
          playoff_teams?: number
          queues?: NonNullable<Json>
          rookie_pick_ids?: string[]
          rounds?: number
          season?: number
          season_start?: string | null
          seconds_per_pick?: number
          status?: string
          updated_at?: string
          weeks?: number
        }
        Update: {
          current_pick?: number
          draft_kind?: string
          draft_order?: string[]
          league_id?: string
          max_adds_week?: number | null
          max_games_week?: number | null
          max_starts_week?: number | null
          paused?: boolean
          pick_expires_at?: string | null
          playoff_teams?: number
          queues?: NonNullable<Json>
          rookie_pick_ids?: string[]
          rounds?: number
          season?: number
          season_start?: string | null
          seconds_per_pick?: number
          status?: string
          updated_at?: string
          weeks?: number
        }
        Relationships: [
          {
            foreignKeyName: "hoops_leagues_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: true
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      hoops_matchups: {
        Row: {
          league_id: string
          team_a: string
          team_b: string | null
          week: number
        }
        ComputedFields: never
        Insert: {
          league_id: string
          team_a: string
          team_b?: string | null
          week: number
        }
        Update: {
          league_id?: string
          team_a?: string
          team_b?: string | null
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "hoops_matchups_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoops_matchups_team_a_fkey"
            columns: ["team_a"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoops_matchups_team_b_fkey"
            columns: ["team_b"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      hoops_picks: {
        Row: {
          auto: boolean
          league_id: string
          made_at: string
          overall: number
          player_id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          auto?: boolean
          league_id: string
          made_at?: string
          overall: number
          player_id: string
          team_id: string
        }
        Update: {
          auto?: boolean
          league_id?: string
          made_at?: string
          overall?: number
          player_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hoops_picks_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoops_picks_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      hoops_team_weeks: {
        Row: {
          games: number
          league_id: string
          points: number
          stamp: string
          team_id: string
          totals: NonNullable<Json>
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          games?: number
          league_id: string
          points?: number
          stamp?: string
          team_id: string
          totals?: NonNullable<Json>
          updated_at?: string
          week: number
        }
        Update: {
          games?: number
          league_id?: string
          points?: number
          stamp?: string
          team_id?: string
          totals?: NonNullable<Json>
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "hoops_team_weeks_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoops_team_weeks_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      hoops_trades: {
        Row: {
          created_at: string
          from_team: string
          id: string
          league_id: string
          note: string
          receive: string[]
          receive_picks: string[]
          resolved_at: string | null
          send: string[]
          send_picks: string[]
          status: string
          to_team: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_team: string
          id?: string
          league_id: string
          note?: string
          receive?: string[]
          receive_picks?: string[]
          resolved_at?: string | null
          send?: string[]
          send_picks?: string[]
          status?: string
          to_team: string
        }
        Update: {
          created_at?: string
          from_team?: string
          id?: string
          league_id?: string
          note?: string
          receive?: string[]
          receive_picks?: string[]
          resolved_at?: string | null
          send?: string[]
          send_picks?: string[]
          status?: string
          to_team?: string
        }
        Relationships: [
          {
            foreignKeyName: "hoops_trades_from_team_fkey"
            columns: ["from_team"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoops_trades_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hoops_trades_to_team_fkey"
            columns: ["to_team"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      injury_stints: {
        Row: {
          athlete_id: string
          injury_key: string | null
          last_seen: string
          name: string
          position: string
          reason: string
          region: string | null
          returned_on: string | null
          source: string
          sport: string
          started_on: string
          team_code: string
          worst_level: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          injury_key?: string | null
          last_seen?: string
          name?: string
          position?: string
          reason?: string
          region?: string | null
          returned_on?: string | null
          source?: string
          sport: string
          started_on: string
          team_code?: string
          worst_level?: string
        }
        Update: {
          athlete_id?: string
          injury_key?: string | null
          last_seen?: string
          name?: string
          position?: string
          reason?: string
          region?: string | null
          returned_on?: string | null
          source?: string
          sport?: string
          started_on?: string
          team_code?: string
          worst_level?: string
        }
        Relationships: []
      }
      job_config: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      job_locks: {
        Row: {
          job: string
          last_duration_ms: number | null
          last_result: string | null
          last_run_at: string | null
          locked_until: string | null
        }
        ComputedFields: never
        Insert: {
          job: string
          last_duration_ms?: number | null
          last_result?: string | null
          last_run_at?: string | null
          locked_until?: string | null
        }
        Update: {
          job?: string
          last_duration_ms?: number | null
          last_result?: string | null
          last_run_at?: string | null
          locked_until?: string | null
        }
        Relationships: []
      }
      jump_ladder: {
        Row: {
          draws: number
          losses: number
          rating: number
          updated_at: string
          user_id: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          draws?: number
          losses?: number
          rating?: number
          updated_at?: string
          user_id: string
          wins?: number
        }
        Update: {
          draws?: number
          losses?: number
          rating?: number
          updated_at?: string
          user_id?: string
          wins?: number
        }
        Relationships: []
      }
      jump_matches: {
        Row: {
          code: string
          created_at: string
          guest: string | null
          guest_team: number | null
          host: string
          host_team: number
          id: string
          open_match: boolean
          ranked: boolean
          rated: boolean
          reports: NonNullable<Json>
          score: number[] | null
          seed: number
          settings: NonNullable<Json>
          started_at: string | null
          status: string
          updated_at: string
          winner: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          guest?: string | null
          guest_team?: number | null
          host: string
          host_team: number
          id?: string
          open_match?: boolean
          ranked?: boolean
          rated?: boolean
          reports?: NonNullable<Json>
          score?: number[] | null
          seed: number
          settings?: NonNullable<Json>
          started_at?: string | null
          status?: string
          updated_at?: string
          winner?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          guest?: string | null
          guest_team?: number | null
          host?: string
          host_team?: number
          id?: string
          open_match?: boolean
          ranked?: boolean
          rated?: boolean
          reports?: NonNullable<Json>
          score?: number[] | null
          seed?: number
          settings?: NonNullable<Json>
          started_at?: string | null
          status?: string
          updated_at?: string
          winner?: string | null
        }
        Relationships: []
      }
      knockout_results: {
        Row: {
          by_commish: boolean
          created_at: string
          id: string
          league_id: string
          margin: number
          outcome: string
          released: NonNullable<Json>
          score: number
          season: number
          survivors: number
          team_id: string
          week: number
        }
        ComputedFields: never
        Insert: {
          by_commish?: boolean
          created_at?: string
          id?: string
          league_id: string
          margin?: number
          outcome: string
          released?: NonNullable<Json>
          score?: number
          season: number
          survivors?: number
          team_id: string
          week: number
        }
        Update: {
          by_commish?: boolean
          created_at?: string
          id?: string
          league_id?: string
          margin?: number
          outcome?: string
          released?: NonNullable<Json>
          score?: number
          season?: number
          survivors?: number
          team_id?: string
          week?: number
        }
        Relationships: []
      }
      lab_alert_log: {
        Row: {
          alert_key: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alert_key: string
          sent_at?: string
          user_id: string
        }
        Update: {
          alert_key?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      lab_cache: {
        Row: {
          built_at: string
          key: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          built_at?: string
          key: string
          payload: NonNullable<Json>
        }
        Update: {
          built_at?: string
          key?: string
          payload?: NonNullable<Json>
        }
        Relationships: []
      }
      lab_espn_credentials: {
        Row: {
          espn_s2: string
          lab_team_id: string
          swid: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          espn_s2: string
          lab_team_id: string
          swid: string
          updated_at?: string
        }
        Update: {
          espn_s2?: string
          lab_team_id?: string
          swid?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_espn_credentials_lab_team_id_fkey"
            columns: ["lab_team_id"]
            isOneToOne: true
            referencedRelation: "lab_teams"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_poll_votes: {
        Row: {
          created_at: string
          option_index: number
          poll_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          option_index: number
          poll_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          option_index?: number
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lab_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "lab_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      lab_polls: {
        Row: {
          closes_at: string
          created_at: string
          id: string
          kind: string
          options: NonNullable<Json>
          owner_id: string
          question: string
        }
        ComputedFields: never
        Insert: {
          closes_at?: string
          created_at?: string
          id?: string
          kind: string
          options?: NonNullable<Json>
          owner_id: string
          question: string
        }
        Update: {
          closes_at?: string
          created_at?: string
          id?: string
          kind?: string
          options?: NonNullable<Json>
          owner_id?: string
          question?: string
        }
        Relationships: []
      }
      lab_ros_snapshots: {
        Row: {
          created_at: string
          ranks: NonNullable<Json>
          scoring_key: string
          season: number
          week: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ranks?: NonNullable<Json>
          scoring_key: string
          season: number
          week: number
        }
        Update: {
          created_at?: string
          ranks?: NonNullable<Json>
          scoring_key?: string
          season?: number
          week?: number
        }
        Relationships: []
      }
      lab_saved_trades: {
        Row: {
          created_at: string
          get: NonNullable<Json>
          give: NonNullable<Json>
          id: string
          lab_team_key: string
          label: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          get?: NonNullable<Json>
          give?: NonNullable<Json>
          id?: string
          lab_team_key?: string
          label?: string
          user_id: string
        }
        Update: {
          created_at?: string
          get?: NonNullable<Json>
          give?: NonNullable<Json>
          id?: string
          lab_team_key?: string
          label?: string
          user_id?: string
        }
        Relationships: []
      }
      lab_teams: {
        Row: {
          created_at: string
          external_id: string
          id: string
          my_team_id: string | null
          name: string
          provider: string
          refreshed_at: string | null
          settings: NonNullable<Json>
          snapshot: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_id?: string
          id?: string
          my_team_id?: string | null
          name?: string
          provider: string
          refreshed_at?: string | null
          settings?: NonNullable<Json>
          snapshot?: Json | null
          user_id: string
        }
        Update: {
          created_at?: string
          external_id?: string
          id?: string
          my_team_id?: string | null
          name?: string
          provider?: string
          refreshed_at?: string | null
          settings?: NonNullable<Json>
          snapshot?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      lab_trending: {
        Row: {
          day: string
          hits: number
          key: string
          kind: string
          label: string
        }
        ComputedFields: never
        Insert: {
          day?: string
          hits?: number
          key: string
          kind: string
          label?: string
        }
        Update: {
          day?: string
          hits?: number
          key?: string
          kind?: string
          label?: string
        }
        Relationships: []
      }
      lab_usage_extra: {
        Row: {
          fetched_at: string
          players: NonNullable<Json>
          season: number
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          players?: NonNullable<Json>
          season: number
        }
        Update: {
          fetched_at?: string
          players?: NonNullable<Json>
          season?: number
        }
        Relationships: []
      }
      league_crowns: {
        Row: {
          league_id: string
          snapped_at: string
          snapshot_bank: number
          user_ids: string[]
          week_key: string
        }
        ComputedFields: never
        Insert: {
          league_id: string
          snapped_at?: string
          snapshot_bank?: number
          user_ids?: string[]
          week_key: string
        }
        Update: {
          league_id?: string
          snapped_at?: string
          snapshot_bank?: number
          user_ids?: string[]
          week_key?: string
        }
        Relationships: []
      }
      league_data_versions: {
        Row: {
          changed_at: string
          league_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          league_id: string
          version?: number
        }
        Update: {
          changed_at?: string
          league_id?: string
          version?: number
        }
        Relationships: []
      }
      league_draft_results: {
        Row: {
          league_id: string
          overall_pick: number
          pick_in_round: number
          player_id: string | null
          player_name: string
          position: string
          round: number
          season: number
          source: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          league_id: string
          overall_pick: number
          pick_in_round: number
          player_id?: string | null
          player_name?: string
          position?: string
          round: number
          season: number
          source?: string
          team_id: string
        }
        Update: {
          league_id?: string
          overall_pick?: number
          pick_in_round?: number
          player_id?: string | null
          player_name?: string
          position?: string
          round?: number
          season?: number
          source?: string
          team_id?: string
        }
        Relationships: []
      }
      league_espn_credentials: {
        Row: {
          espn_s2: string
          league_id: string
          swid: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          espn_s2: string
          league_id: string
          swid: string
          updated_at?: string
        }
        Update: {
          espn_s2?: string
          league_id?: string
          swid?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_espn_credentials_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: true
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_expansions: {
        Row: {
          created_at: string
          created_by: string | null
          current_pick: number
          id: string
          league_id: string
          max_loss: number
          new_team_ids: string[]
          pick_order: NonNullable<Json>
          protect_count: number
          rookie_entry: string
          rounds: number
          season: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          current_pick?: number
          id?: string
          league_id: string
          max_loss?: number
          new_team_ids?: string[]
          pick_order?: NonNullable<Json>
          protect_count?: number
          rookie_entry?: string
          rounds?: number
          season: number
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          current_pick?: number
          id?: string
          league_id?: string
          max_loss?: number
          new_team_ids?: string[]
          pick_order?: NonNullable<Json>
          protect_count?: number
          rookie_entry?: string
          rounds?: number
          season?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_expansions_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_history_drafts: {
        Row: {
          espn_team_id: number
          id: string
          keeper: boolean
          league_id: string
          overall_pick: number
          player_espn_id: string
          player_name: string
          position: string
          round: number
          season: number
        }
        ComputedFields: never
        Insert: {
          espn_team_id: number
          id?: string
          keeper?: boolean
          league_id: string
          overall_pick: number
          player_espn_id: string
          player_name?: string
          position?: string
          round: number
          season: number
        }
        Update: {
          espn_team_id?: number
          id?: string
          keeper?: boolean
          league_id?: string
          overall_pick?: number
          player_espn_id?: string
          player_name?: string
          position?: string
          round?: number
          season?: number
        }
        Relationships: [
          {
            foreignKeyName: "league_history_drafts_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_history_franchises: {
        Row: {
          espn_team_id: number
          former_label: string | null
          id: string
          league_id: string
          owner_ids: string[]
          owner_name: string
          season: number
          team_id: string | null
          team_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          espn_team_id: number
          former_label?: string | null
          id?: string
          league_id: string
          owner_ids?: string[]
          owner_name?: string
          season: number
          team_id?: string | null
          team_name?: string
          updated_at?: string
        }
        Update: {
          espn_team_id?: number
          former_label?: string | null
          id?: string
          league_id?: string
          owner_ids?: string[]
          owner_name?: string
          season?: number
          team_id?: string | null
          team_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_history_franchises_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_history_franchises_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      league_history_matchups: {
        Row: {
          away_espn_id: number
          away_pts: number
          home_espn_id: number
          home_pts: number
          id: string
          is_playoff: boolean
          league_id: string
          season: number
          week: number
        }
        ComputedFields: never
        Insert: {
          away_espn_id: number
          away_pts: number
          home_espn_id: number
          home_pts: number
          id?: string
          is_playoff?: boolean
          league_id: string
          season: number
          week: number
        }
        Update: {
          away_espn_id?: number
          away_pts?: number
          home_espn_id?: number
          home_pts?: number
          id?: string
          is_playoff?: boolean
          league_id?: string
          season?: number
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "league_history_matchups_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_history_rosters: {
        Row: {
          espn_team_id: number
          id: string
          league_id: string
          matchup_week: number | null
          player_espn_id: string
          player_name: string
          points: number
          position: string
          season: number
          slot: string
          week: number
        }
        ComputedFields: never
        Insert: {
          espn_team_id: number
          id?: string
          league_id: string
          matchup_week?: number | null
          player_espn_id: string
          player_name?: string
          points?: number
          position?: string
          season: number
          slot?: string
          week: number
        }
        Update: {
          espn_team_id?: number
          id?: string
          league_id?: string
          matchup_week?: number | null
          player_espn_id?: string
          player_name?: string
          points?: number
          position?: string
          season?: number
          slot?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "league_history_rosters_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_history_trades: {
        Row: {
          a_gets: NonNullable<Json>
          b_gets: NonNullable<Json>
          id: string
          league_id: string
          season: number
          team_a: number
          team_b: number
          week: number
        }
        ComputedFields: never
        Insert: {
          a_gets?: NonNullable<Json>
          b_gets?: NonNullable<Json>
          id?: string
          league_id: string
          season: number
          team_a: number
          team_b: number
          week: number
        }
        Update: {
          a_gets?: NonNullable<Json>
          b_gets?: NonNullable<Json>
          id?: string
          league_id?: string
          season?: number
          team_a?: number
          team_b?: number
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "league_history_trades_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_invites: {
        Row: {
          created_at: string
          id: string
          invitee_id: string
          inviter_id: string
          league_id: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invitee_id: string
          inviter_id: string
          league_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          league_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_invites_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_keepers: {
        Row: {
          cost_round: number | null
          created_at: string
          league_id: string
          player_id: string
          season: number
          team_id: string
        }
        ComputedFields: never
        Insert: {
          cost_round?: number | null
          created_at?: string
          league_id: string
          player_id: string
          season: number
          team_id: string
        }
        Update: {
          cost_round?: number | null
          created_at?: string
          league_id?: string
          player_id?: string
          season?: number
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_keepers_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_keepers_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      league_members: {
        Row: {
          created_at: string
          hidden: boolean
          id: string
          league_id: string
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hidden?: boolean
          id?: string
          league_id: string
          role?: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          hidden?: boolean
          id?: string
          league_id?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_members_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_punishments: {
        Row: {
          completed_at: string | null
          created_at: string
          description: string
          id: string
          league_id: string
          loser_name: string | null
          loser_team_id: string | null
          proof_by: string | null
          proof_caption: string | null
          proof_path: string | null
          season: number
          set_by: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          description: string
          id?: string
          league_id: string
          loser_name?: string | null
          loser_team_id?: string | null
          proof_by?: string | null
          proof_caption?: string | null
          proof_path?: string | null
          season: number
          set_by?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          description?: string
          id?: string
          league_id?: string
          loser_name?: string | null
          loser_team_id?: string | null
          proof_by?: string | null
          proof_caption?: string | null
          proof_path?: string | null
          season?: number
          set_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "league_punishments_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_punishments_loser_team_id_fkey"
            columns: ["loser_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      league_removed_members: {
        Row: {
          league_id: string
          removed_at: string
          removed_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          league_id: string
          removed_at?: string
          removed_by?: string | null
          user_id: string
        }
        Update: {
          league_id?: string
          removed_at?: string
          removed_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_removed_members_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_rule_proposals: {
        Row: {
          closes_at: string
          created_at: string
          details: string
          id: string
          league_id: string
          no_count: number | null
          proposed_by: string | null
          resolved_at: string | null
          status: string
          threshold: string
          title: string
          yes_count: number | null
        }
        ComputedFields: never
        Insert: {
          closes_at: string
          created_at?: string
          details?: string
          id?: string
          league_id: string
          no_count?: number | null
          proposed_by?: string | null
          resolved_at?: string | null
          status?: string
          threshold?: string
          title: string
          yes_count?: number | null
        }
        Update: {
          closes_at?: string
          created_at?: string
          details?: string
          id?: string
          league_id?: string
          no_count?: number | null
          proposed_by?: string | null
          resolved_at?: string | null
          status?: string
          threshold?: string
          title?: string
          yes_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "league_rule_proposals_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_rule_votes: {
        Row: {
          created_at: string
          proposal_id: string
          user_id: string
          vote: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          proposal_id: string
          user_id: string
          vote: boolean
        }
        Update: {
          created_at?: string
          proposal_id?: string
          user_id?: string
          vote?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "league_rule_votes_proposal_id_fkey"
            columns: ["proposal_id"]
            isOneToOne: false
            referencedRelation: "league_rule_proposals"
            referencedColumns: ["id"]
          },
        ]
      }
      league_seasons: {
        Row: {
          ceremony: NonNullable<Json>
          champion_team_id: string | null
          finalized_at: string
          league_id: string
          league_wrap: NonNullable<Json>
          runner_up_team_id: string | null
          season: number
          sport: string
          standings: NonNullable<Json>
          team_wraps: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          ceremony?: NonNullable<Json>
          champion_team_id?: string | null
          finalized_at?: string
          league_id: string
          league_wrap?: NonNullable<Json>
          runner_up_team_id?: string | null
          season: number
          sport?: string
          standings?: NonNullable<Json>
          team_wraps?: NonNullable<Json>
        }
        Update: {
          ceremony?: NonNullable<Json>
          champion_team_id?: string | null
          finalized_at?: string
          league_id?: string
          league_wrap?: NonNullable<Json>
          runner_up_team_id?: string | null
          season?: number
          sport?: string
          standings?: NonNullable<Json>
          team_wraps?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "league_seasons_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_settings: {
        Row: {
          categories_json: Json | null
          college_json: NonNullable<Json>
          draft_json: NonNullable<Json>
          dynasty_json: Json | null
          league_id: string
          lock_lineups_at: string
          projection_source: string
          roster_slots_json: NonNullable<Json>
          schedule_json: NonNullable<Json>
          scoring_json: NonNullable<Json>
          team_count: number
          trade_json: NonNullable<Json>
          updated_at: string
          waiver_json: NonNullable<Json>
          waivers_processed_at: string | null
          week_lock_time: string | null
        }
        ComputedFields: never
        Insert: {
          categories_json?: Json | null
          college_json?: NonNullable<Json>
          draft_json?: NonNullable<Json>
          dynasty_json?: Json | null
          league_id: string
          lock_lineups_at?: string
          projection_source?: string
          roster_slots_json?: NonNullable<Json>
          schedule_json?: NonNullable<Json>
          scoring_json?: NonNullable<Json>
          team_count?: number
          trade_json?: NonNullable<Json>
          updated_at?: string
          waiver_json?: NonNullable<Json>
          waivers_processed_at?: string | null
          week_lock_time?: string | null
        }
        Update: {
          categories_json?: Json | null
          college_json?: NonNullable<Json>
          draft_json?: NonNullable<Json>
          dynasty_json?: Json | null
          league_id?: string
          lock_lineups_at?: string
          projection_source?: string
          roster_slots_json?: NonNullable<Json>
          schedule_json?: NonNullable<Json>
          scoring_json?: NonNullable<Json>
          team_count?: number
          trade_json?: NonNullable<Json>
          updated_at?: string
          waiver_json?: NonNullable<Json>
          waivers_processed_at?: string | null
          week_lock_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "league_settings_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: true
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_trade_items: {
        Row: {
          asset_sport: string
          from_team_id: string
          id: string
          league_id: string
          pick_id: string | null
          pick_key: string | null
          player_id: string | null
          player_key: string | null
          to_team_id: string
          trade_id: string
        }
        ComputedFields: never
        Insert: {
          asset_sport?: string
          from_team_id: string
          id?: string
          league_id: string
          pick_id?: string | null
          pick_key?: string | null
          player_id?: string | null
          player_key?: string | null
          to_team_id: string
          trade_id: string
        }
        Update: {
          asset_sport?: string
          from_team_id?: string
          id?: string
          league_id?: string
          pick_id?: string | null
          pick_key?: string | null
          player_id?: string | null
          player_key?: string | null
          to_team_id?: string
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_trade_items_from_team_id_fkey"
            columns: ["from_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_trade_items_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_trade_items_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "dynasty_pick_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_trade_items_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_trade_items_to_team_id_fkey"
            columns: ["to_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_trade_items_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "league_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      league_trade_parties: {
        Row: {
          accepted_at: string | null
          created_at: string
          id: string
          is_proposer: boolean
          league_id: string
          team_id: string
          trade_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          is_proposer?: boolean
          league_id: string
          team_id: string
          trade_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          id?: string
          is_proposer?: boolean
          league_id?: string
          team_id?: string
          trade_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_trade_parties_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "league_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      league_trade_votes: {
        Row: {
          created_at: string
          id: string
          league_id: string
          trade_id: string
          user_id: string
          vote: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id: string
          trade_id: string
          user_id: string
          vote?: string
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string
          trade_id?: string
          user_id?: string
          vote?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_trade_votes_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_trade_votes_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: false
            referencedRelation: "league_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      league_trades: {
        Row: {
          created_at: string
          effective_week: number | null
          external_key: string | null
          from_team_id: string
          id: string
          league_id: string
          note: string
          proposed_by: string | null
          resolved_at: string | null
          resolved_by: string | null
          review_until: string | null
          source: string
          status: string
          to_team_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effective_week?: number | null
          external_key?: string | null
          from_team_id: string
          id?: string
          league_id: string
          note?: string
          proposed_by?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          review_until?: string | null
          source?: string
          status?: string
          to_team_id: string
        }
        Update: {
          created_at?: string
          effective_week?: number | null
          external_key?: string | null
          from_team_id?: string
          id?: string
          league_id?: string
          note?: string
          proposed_by?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          review_until?: string | null
          source?: string
          status?: string
          to_team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_trades_from_team_id_fkey"
            columns: ["from_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_trades_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_trades_to_team_id_fkey"
            columns: ["to_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      league_transactions: {
        Row: {
          created_at: string
          created_by: string | null
          detail: NonNullable<Json>
          id: string
          kind: string
          league_id: string
          other_team_id: string | null
          summary: string
          team_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          detail?: NonNullable<Json>
          id?: string
          kind: string
          league_id: string
          other_team_id?: string | null
          summary?: string
          team_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          detail?: NonNullable<Json>
          id?: string
          kind?: string
          league_id?: string
          other_team_id?: string | null
          summary?: string
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "league_transactions_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_transactions_other_team_id_fkey"
            columns: ["other_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_transactions_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      league_waiver_assets: {
        Row: {
          asset_sport: string
          created_at: string
          id: string
          league_id: string
          player_key: string
          waiver_until: string
        }
        ComputedFields: never
        Insert: {
          asset_sport: string
          created_at?: string
          id?: string
          league_id: string
          player_key: string
          waiver_until: string
        }
        Update: {
          asset_sport?: string
          created_at?: string
          id?: string
          league_id?: string
          player_key?: string
          waiver_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_waiver_assets_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      league_waiver_claims: {
        Row: {
          asset_sport: string
          bid: number
          created_at: string
          created_by: string
          drop_player_key: string | null
          id: string
          league_id: string
          moves: Json | null
          player_key: string
          processed_at: string | null
          rank: number | null
          result_note: string
          status: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          asset_sport: string
          bid?: number
          created_at?: string
          created_by: string
          drop_player_key?: string | null
          id?: string
          league_id: string
          moves?: Json | null
          player_key: string
          processed_at?: string | null
          rank?: number | null
          result_note?: string
          status?: string
          team_id: string
        }
        Update: {
          asset_sport?: string
          bid?: number
          created_at?: string
          created_by?: string
          drop_player_key?: string | null
          id?: string
          league_id?: string
          moves?: Json | null
          player_key?: string
          processed_at?: string | null
          rank?: number | null
          result_note?: string
          status?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_waiver_claims_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_waiver_claims_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      league_waiver_players: {
        Row: {
          asset_sport: string
          created_at: string
          id: string
          league_id: string
          player_id: string
          player_key: string | null
          waiver_until: string
        }
        ComputedFields: never
        Insert: {
          asset_sport?: string
          created_at?: string
          id?: string
          league_id: string
          player_id: string
          player_key?: string | null
          waiver_until: string
        }
        Update: {
          asset_sport?: string
          created_at?: string
          id?: string
          league_id?: string
          player_id?: string
          player_key?: string | null
          waiver_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "league_waiver_players_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "league_waiver_players_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      league_week_limits: {
        Row: {
          item_id: string
          league_id: string
          sold_count: number
          week_key: string
        }
        ComputedFields: never
        Insert: {
          item_id: string
          league_id: string
          sold_count?: number
          week_key: string
        }
        Update: {
          item_id?: string
          league_id?: string
          sold_count?: number
          week_key?: string
        }
        Relationships: []
      }
      league_weekly_jobs: {
        Row: {
          attempts: number
          created_at: string
          errors: string[]
          finished_at: string | null
          league_id: string
          mode: string
          season: number
          started_at: string | null
          status: string
          week: number
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          errors?: string[]
          finished_at?: string | null
          league_id: string
          mode: string
          season: number
          started_at?: string | null
          status?: string
          week: number
        }
        Update: {
          attempts?: number
          created_at?: string
          errors?: string[]
          finished_at?: string | null
          league_id?: string
          mode?: string
          season?: number
          started_at?: string | null
          status?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "league_weekly_jobs_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      leagues: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          invite_code: string
          is_test_league: boolean
          league_format: string
          name: string
          open_listing: boolean
          open_note: string
          parent_league_id: string | null
          scoring_format: string
          season_year: number
          slug: string
          sport: string
          status: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          invite_code: string
          is_test_league?: boolean
          league_format?: string
          name: string
          open_listing?: boolean
          open_note?: string
          parent_league_id?: string | null
          scoring_format?: string
          season_year?: number
          slug: string
          sport?: string
          status?: string
          timezone?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          invite_code?: string
          is_test_league?: boolean
          league_format?: string
          name?: string
          open_listing?: boolean
          open_note?: string
          parent_league_id?: string | null
          scoring_format?: string
          season_year?: number
          slug?: string
          sport?: string
          status?: string
          timezone?: string
        }
        Relationships: [
          {
            foreignKeyName: "leagues_parent_league_id_fkey"
            columns: ["parent_league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      lineup_slots: {
        Row: {
          id: string
          league_id: string
          lineup_id: string
          player_id: string | null
          slot_index: number
          slot_type: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          league_id: string
          lineup_id: string
          player_id?: string | null
          slot_index: number
          slot_type: string
        }
        Update: {
          id?: string
          league_id?: string
          lineup_id?: string
          player_id?: string | null
          slot_index?: number
          slot_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "lineup_slots_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lineup_slots_lineup_id_fkey"
            columns: ["lineup_id"]
            isOneToOne: false
            referencedRelation: "lineups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lineup_slots_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      lineups: {
        Row: {
          edited_at: string | null
          edited_by: string | null
          id: string
          league_id: string
          status: string
          team_id: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          edited_at?: string | null
          edited_by?: string | null
          id?: string
          league_id: string
          status?: string
          team_id: string
          updated_at?: string
          week: number
        }
        Update: {
          edited_at?: string | null
          edited_by?: string | null
          id?: string
          league_id?: string
          status?: string
          team_id?: string
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "lineups_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lineups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      live_activity_follows: {
        Row: {
          competition: string
          created_at: string
          ended_at: string | null
          external_event_id: string | null
          id: string
          last_fingerprint: string | null
          last_state: Json | null
          league_id: string | null
          matchup_id: string | null
          sport: Database["public"]["Enums"]["live_activity_sport"]
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          competition?: string
          created_at?: string
          ended_at?: string | null
          external_event_id?: string | null
          id?: string
          last_fingerprint?: string | null
          last_state?: Json | null
          league_id?: string | null
          matchup_id?: string | null
          sport: Database["public"]["Enums"]["live_activity_sport"]
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          competition?: string
          created_at?: string
          ended_at?: string | null
          external_event_id?: string | null
          id?: string
          last_fingerprint?: string | null
          last_state?: Json | null
          league_id?: string | null
          matchup_id?: string | null
          sport?: Database["public"]["Enums"]["live_activity_sport"]
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_activity_follows_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_activity_follows_matchup_id_fkey"
            columns: ["matchup_id"]
            isOneToOne: false
            referencedRelation: "schedule_matchups"
            referencedColumns: ["id"]
          },
        ]
      }
      live_activity_preferences: {
        Row: {
          enabled: boolean
          fantasy: boolean
          mlb: boolean
          nba: boolean
          ncaaf: boolean
          ncaam: boolean
          ncaaw: boolean
          nfl: boolean
          nhl: boolean
          soccer: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          fantasy?: boolean
          mlb?: boolean
          nba?: boolean
          ncaaf?: boolean
          ncaam?: boolean
          ncaaw?: boolean
          nfl?: boolean
          nhl?: boolean
          soccer?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          fantasy?: boolean
          mlb?: boolean
          nba?: boolean
          ncaaf?: boolean
          ncaam?: boolean
          ncaaw?: boolean
          nfl?: boolean
          nhl?: boolean
          soccer?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      live_activity_registrations: {
        Row: {
          activity_id: string
          created_at: string
          expires_at: string | null
          follow_id: string
          id: string
          platform: string
          push_token: string
          revoked_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_id: string
          created_at?: string
          expires_at?: string | null
          follow_id: string
          id?: string
          platform?: string
          push_token: string
          revoked_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activity_id?: string
          created_at?: string
          expires_at?: string | null
          follow_id?: string
          id?: string
          platform?: string
          push_token?: string
          revoked_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_activity_registrations_follow_id_fkey"
            columns: ["follow_id"]
            isOneToOne: false
            referencedRelation: "live_activity_follows"
            referencedColumns: ["id"]
          },
        ]
      }
      live_activity_update_log: {
        Row: {
          created_at: string
          event_kind: string
          fingerprint: string
          id: string
          provider_message_id: string | null
          registration_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_kind: string
          fingerprint: string
          id?: string
          provider_message_id?: string | null
          registration_id: string
        }
        Update: {
          created_at?: string
          event_kind?: string
          fingerprint?: string
          id?: string
          provider_message_id?: string | null
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_activity_update_log_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "live_activity_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      live_picks: {
        Row: {
          base_away: number
          base_home: number
          competition: string
          created_at: string
          day: string
          external_game_id: string
          id: string
          kind: string
          label: string
          period: number
          points: number
          settled_at: string | null
          side: string
          sport: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          base_away?: number
          base_home?: number
          competition?: string
          created_at?: string
          day: string
          external_game_id: string
          id?: string
          kind: string
          label?: string
          period?: number
          points?: number
          settled_at?: string | null
          side: string
          sport: string
          status?: string
          user_id: string
        }
        Update: {
          base_away?: number
          base_home?: number
          competition?: string
          created_at?: string
          day?: string
          external_game_id?: string
          id?: string
          kind?: string
          label?: string
          period?: number
          points?: number
          settled_at?: string | null
          side?: string
          sport?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      live_prop_windows: {
        Row: {
          closes_at: string
          created_at: string
          external_game_id: string
          id: string
          opened_at: string
          phase: string
          phase_key: string
          snapshot: NonNullable<Json>
          sport: string
        }
        ComputedFields: never
        Insert: {
          closes_at: string
          created_at?: string
          external_game_id: string
          id?: string
          opened_at?: string
          phase: string
          phase_key: string
          snapshot?: NonNullable<Json>
          sport: string
        }
        Update: {
          closes_at?: string
          created_at?: string
          external_game_id?: string
          id?: string
          opened_at?: string
          phase?: string
          phase_key?: string
          snapshot?: NonNullable<Json>
          sport?: string
        }
        Relationships: []
      }
      live_refresh_claims: {
        Row: {
          key: string
          next_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          next_at: string
        }
        Update: {
          key?: string
          next_at?: string
        }
        Relationships: []
      }
      live_watch_starts: {
        Row: {
          game_id: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          game_id: string
          started_at?: string
          user_id: string
        }
        Update: {
          game_id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      market_values: {
        Row: {
          fetched_at: string
          full_name: string
          id: string
          match_key: string
          overall_rank: number | null
          player_id: string | null
          position: string
          position_rank: number | null
          source: string
          value: number
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          full_name: string
          id?: string
          match_key: string
          overall_rank?: number | null
          player_id?: string | null
          position: string
          position_rank?: number | null
          source?: string
          value?: number
        }
        Update: {
          fetched_at?: string
          full_name?: string
          id?: string
          match_key?: string
          overall_rank?: number | null
          player_id?: string | null
          position?: string
          position_rank?: number | null
          source?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "market_values_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      matchup_alert_state: {
        Row: {
          away_team_id: string
          home_team_id: string
          last_alerted_at: string | null
          last_home_margin: number | null
          last_home_win_pct: number | null
          league_id: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          away_team_id: string
          home_team_id: string
          last_alerted_at?: string | null
          last_home_margin?: number | null
          last_home_win_pct?: number | null
          league_id: string
          updated_at?: string
          week: number
        }
        Update: {
          away_team_id?: string
          home_team_id?: string
          last_alerted_at?: string | null
          last_home_margin?: number | null
          last_home_win_pct?: number | null
          league_id?: string
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "matchup_alert_state_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      matchup_grade_snapshots: {
        Row: {
          adjusted_score: number
          confidence: string
          context_team: string
          evidence: NonNullable<Json>
          grade: number
          id: string
          model_version: string
          position: string
          position_rank: number
          published_at: string
          scoring_key: string
          season: number
          source_updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          adjusted_score: number
          confidence: string
          context_team: string
          evidence?: NonNullable<Json>
          grade: number
          id?: string
          model_version?: string
          position: string
          position_rank: number
          published_at?: string
          scoring_key: string
          season: number
          source_updated_at: string
          week: number
        }
        Update: {
          adjusted_score?: number
          confidence?: string
          context_team?: string
          evidence?: NonNullable<Json>
          grade?: number
          id?: string
          model_version?: string
          position?: string
          position_rank?: number
          published_at?: string
          scoring_key?: string
          season?: number
          source_updated_at?: string
          week?: number
        }
        Relationships: []
      }
      matchup_messages: {
        Row: {
          body: string
          created_at: string
          home_team_id: string
          id: string
          league_id: string
          season: number
          user_id: string
          week: number
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          home_team_id: string
          id?: string
          league_id: string
          season: number
          user_id: string
          week: number
        }
        Update: {
          body?: string
          created_at?: string
          home_team_id?: string
          id?: string
          league_id?: string
          season?: number
          user_id?: string
          week?: number
        }
        Relationships: []
      }
      matchup_win_history: {
        Row: {
          away_actual: number
          away_projected: number
          away_team_id: string
          captured_at: string
          home_actual: number
          home_projected: number
          home_team_id: string
          home_win_pct: number
          id: string
          league_id: string
          lineup: Json | null
          week: number
        }
        ComputedFields: never
        Insert: {
          away_actual?: number
          away_projected?: number
          away_team_id: string
          captured_at?: string
          home_actual?: number
          home_projected?: number
          home_team_id: string
          home_win_pct: number
          id?: string
          league_id: string
          lineup?: Json | null
          week: number
        }
        Update: {
          away_actual?: number
          away_projected?: number
          away_team_id?: string
          captured_at?: string
          home_actual?: number
          home_projected?: number
          home_team_id?: string
          home_win_pct?: number
          id?: string
          league_id?: string
          lineup?: Json | null
          week?: number
        }
        Relationships: []
      }
      message_requests: {
        Row: {
          body: string
          created_at: string
          id: string
          recipient_id: string
          sender_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          recipient_id: string
          sender_id: string
          status?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          recipient_id?: string
          sender_id?: string
          status?: string
        }
        Relationships: []
      }
      mini_game_picks: {
        Row: {
          created_at: string
          game_date: string
          graded_at: string | null
          id: string
          label: string
          question_key: string
          result: string
          selection: string
          sport: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_date: string
          graded_at?: string | null
          id?: string
          label?: string
          question_key: string
          result?: string
          selection: string
          sport: string
          user_id: string
        }
        Update: {
          created_at?: string
          game_date?: string
          graded_at?: string | null
          id?: string
          label?: string
          question_key?: string
          result?: string
          selection?: string
          sport?: string
          user_id?: string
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
          picks: NonNullable<Json>
          rounds: number
          slot: number
          team_count: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          espn_team_id?: number | null
          id?: string
          owner_key: string
          owner_name?: string
          picks?: NonNullable<Json>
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
          picks?: NonNullable<Json>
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
        ComputedFields: never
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
        ComputedFields: never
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
          board: NonNullable<Json>
          code: string
          created_at: string
          current_overall: number
          host_key: string
          id: string
          name: string
          noise: NonNullable<Json>
          pick_deadline: string | null
          rounds: number
          seconds_per_pick: number
          status: string
          team_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_speed_ms?: number
          board?: NonNullable<Json>
          code: string
          created_at?: string
          current_overall?: number
          host_key?: string
          id?: string
          name?: string
          noise?: NonNullable<Json>
          pick_deadline?: string | null
          rounds?: number
          seconds_per_pick?: number
          status?: string
          team_count?: number
          updated_at?: string
        }
        Update: {
          ai_speed_ms?: number
          board?: NonNullable<Json>
          code?: string
          created_at?: string
          current_overall?: number
          host_key?: string
          id?: string
          name?: string
          noise?: NonNullable<Json>
          pick_deadline?: string | null
          rounds?: number
          seconds_per_pick?: number
          status?: string
          team_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      nba_daily_projections: {
        Row: {
          ceiling: number
          factors: NonNullable<Json>
          floor: number
          fpts: number
          game_date: string
          game_id: string | null
          home: boolean
          opp_code: string | null
          player_id: string
          starts_at: string | null
          stats: NonNullable<Json>
          team_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ceiling?: number
          factors?: NonNullable<Json>
          floor?: number
          fpts?: number
          game_date: string
          game_id?: string | null
          home?: boolean
          opp_code?: string | null
          player_id: string
          starts_at?: string | null
          stats?: NonNullable<Json>
          team_code?: string | null
          updated_at?: string
        }
        Update: {
          ceiling?: number
          factors?: NonNullable<Json>
          floor?: number
          fpts?: number
          game_date?: string
          game_id?: string | null
          home?: boolean
          opp_code?: string | null
          player_id?: string
          starts_at?: string | null
          stats?: NonNullable<Json>
          team_code?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      nba_projection_grades: {
        Row: {
          baseline_mae: number | null
          bias: number
          by_pos: NonNullable<Json>
          created_at: string
          game_date: string
          mae: number
          players: number
        }
        ComputedFields: never
        Insert: {
          baseline_mae?: number | null
          bias?: number
          by_pos?: NonNullable<Json>
          created_at?: string
          game_date: string
          mae?: number
          players?: number
        }
        Update: {
          baseline_mae?: number | null
          bias?: number
          by_pos?: NonNullable<Json>
          created_at?: string
          game_date?: string
          mae?: number
          players?: number
        }
        Relationships: []
      }
      nba_projection_params: {
        Row: {
          calib: number
          pos_group: string
          samples: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calib?: number
          pos_group: string
          samples?: number
          updated_at?: string
        }
        Update: {
          calib?: number
          pos_group?: string
          samples?: number
          updated_at?: string
        }
        Relationships: []
      }
      nba_rank_board: {
        Row: {
          player_id: string
          rank: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          player_id: string
          rank: number
          updated_at?: string
        }
        Update: {
          player_id?: string
          rank?: number
          updated_at?: string
        }
        Relationships: []
      }
      news_items: {
        Row: {
          created_at: string
          external_id: string
          headline: string
          id: string
          notified: boolean
          player_ids: string[]
          published_at: string
          severity: string
          source: string
          summary: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_id: string
          headline: string
          id?: string
          notified?: boolean
          player_ids?: string[]
          published_at?: string
          severity?: string
          source: string
          summary?: string
          url?: string
        }
        Update: {
          created_at?: string
          external_id?: string
          headline?: string
          id?: string
          notified?: boolean
          player_ids?: string[]
          published_at?: string
          severity?: string
          source?: string
          summary?: string
          url?: string
        }
        Relationships: []
      }
      news_posts: {
        Row: {
          body: string
          created_at: string
          id: string
          league_id: string | null
          pinned: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          league_id?: string | null
          pinned?: boolean
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          league_id?: string | null
          pinned?: boolean
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "news_posts_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      news_sync_state: {
        Row: {
          fetched_at: string
          id: boolean
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          id?: boolean
        }
        Update: {
          fetched_at?: string
          id?: boolean
        }
        Relationships: []
      }
      nfl_advanced_weekly: {
        Row: {
          air_yards_share: number | null
          attempts: number | null
          carries: number | null
          cpoe: number | null
          explosive: number | null
          fantasy_ppr: number | null
          opponent: string | null
          pass_epa: number | null
          player_id: string
          rec_epa: number | null
          rec_tds: number | null
          receptions: number | null
          rush_epa: number | null
          rush_tds: number | null
          season: number
          stats_json: NonNullable<Json>
          target_share: number | null
          targets: number | null
          team: string | null
          updated_at: string
          week: number
          wopr: number | null
        }
        ComputedFields: never
        Insert: {
          air_yards_share?: number | null
          attempts?: number | null
          carries?: number | null
          cpoe?: number | null
          explosive?: number | null
          fantasy_ppr?: number | null
          opponent?: string | null
          pass_epa?: number | null
          player_id: string
          rec_epa?: number | null
          rec_tds?: number | null
          receptions?: number | null
          rush_epa?: number | null
          rush_tds?: number | null
          season: number
          stats_json?: NonNullable<Json>
          target_share?: number | null
          targets?: number | null
          team?: string | null
          updated_at?: string
          week: number
          wopr?: number | null
        }
        Update: {
          air_yards_share?: number | null
          attempts?: number | null
          carries?: number | null
          cpoe?: number | null
          explosive?: number | null
          fantasy_ppr?: number | null
          opponent?: string | null
          pass_epa?: number | null
          player_id?: string
          rec_epa?: number | null
          rec_tds?: number | null
          receptions?: number | null
          rush_epa?: number | null
          rush_tds?: number | null
          season?: number
          stats_json?: NonNullable<Json>
          target_share?: number | null
          targets?: number | null
          team?: string | null
          updated_at?: string
          week?: number
          wopr?: number | null
        }
        Relationships: []
      }
      nfl_dvp: {
        Row: {
          adjusted_score: number | null
          completed_through_week: number
          confidence: string
          current_games: number
          current_score: number | null
          defense_team: string
          evidence: NonNullable<Json>
          games: number
          mean_stats: NonNullable<Json>
          model_version: string
          position: string
          prior_games: number
          prior_score: number | null
          recent_score: number | null
          sample_weight: number
          season: number
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjusted_score?: number | null
          completed_through_week?: number
          confidence?: string
          current_games?: number
          current_score?: number | null
          defense_team: string
          evidence?: NonNullable<Json>
          games?: number
          mean_stats?: NonNullable<Json>
          model_version?: string
          position: string
          prior_games?: number
          prior_score?: number | null
          recent_score?: number | null
          sample_weight?: number
          season: number
          source?: string
          updated_at?: string
        }
        Update: {
          adjusted_score?: number | null
          completed_through_week?: number
          confidence?: string
          current_games?: number
          current_score?: number | null
          defense_team?: string
          evidence?: NonNullable<Json>
          games?: number
          mean_stats?: NonNullable<Json>
          model_version?: string
          position?: string
          prior_games?: number
          prior_score?: number | null
          recent_score?: number | null
          sample_weight?: number
          season?: number
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      nfl_game_lines: {
        Row: {
          espn_id: string | null
          game_id: string
          gsis_id: string
          name: string
          opponent: string
          position: string
          postseason: boolean
          season: number
          stats: NonNullable<Json>
          team: string
          team_game: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          espn_id?: string | null
          game_id: string
          gsis_id: string
          name?: string
          opponent?: string
          position?: string
          postseason?: boolean
          season: number
          stats?: NonNullable<Json>
          team: string
          team_game: string
          updated_at?: string
          week: number
        }
        Update: {
          espn_id?: string | null
          game_id?: string
          gsis_id?: string
          name?: string
          opponent?: string
          position?: string
          postseason?: boolean
          season?: number
          stats?: NonNullable<Json>
          team?: string
          team_game?: string
          updated_at?: string
          week?: number
        }
        Relationships: []
      }
      nfl_games: {
        Row: {
          away_score: number
          away_team: string
          clock: string
          down_distance: string
          external_id: string
          home_score: number
          home_team: string
          id: string
          is_red_zone: boolean
          kickoff: string | null
          period: number
          possession: string
          possession_text: string
          season: number
          seconds_remaining: number
          short_detail: string
          status: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          away_score?: number
          away_team: string
          clock?: string
          down_distance?: string
          external_id: string
          home_score?: number
          home_team: string
          id?: string
          is_red_zone?: boolean
          kickoff?: string | null
          period?: number
          possession?: string
          possession_text?: string
          season: number
          seconds_remaining?: number
          short_detail?: string
          status?: string
          updated_at?: string
          week: number
        }
        Update: {
          away_score?: number
          away_team?: string
          clock?: string
          down_distance?: string
          external_id?: string
          home_score?: number
          home_team?: string
          id?: string
          is_red_zone?: boolean
          kickoff?: string | null
          period?: number
          possession?: string
          possession_text?: string
          season?: number
          seconds_remaining?: number
          short_detail?: string
          status?: string
          updated_at?: string
          week?: number
        }
        Relationships: []
      }
      nfl_ngs_season: {
        Row: {
          aggressiveness: number | null
          avg_cushion: number | null
          avg_separation: number | null
          cpoe: number | null
          pass_attempts: number | null
          player_id: string
          position: string | null
          rush_attempts: number | null
          ryoe_per_att: number | null
          season: number
          targets: number | null
          team: string | null
          time_to_throw: number | null
          updated_at: string
          yac_over_expected: number | null
        }
        ComputedFields: never
        Insert: {
          aggressiveness?: number | null
          avg_cushion?: number | null
          avg_separation?: number | null
          cpoe?: number | null
          pass_attempts?: number | null
          player_id: string
          position?: string | null
          rush_attempts?: number | null
          ryoe_per_att?: number | null
          season: number
          targets?: number | null
          team?: string | null
          time_to_throw?: number | null
          updated_at?: string
          yac_over_expected?: number | null
        }
        Update: {
          aggressiveness?: number | null
          avg_cushion?: number | null
          avg_separation?: number | null
          cpoe?: number | null
          pass_attempts?: number | null
          player_id?: string
          position?: string | null
          rush_attempts?: number | null
          ryoe_per_att?: number | null
          season?: number
          targets?: number | null
          team?: string | null
          time_to_throw?: number | null
          updated_at?: string
          yac_over_expected?: number | null
        }
        Relationships: []
      }
      nfl_pbp_context: {
        Row: {
          data: NonNullable<Json>
          season: number
          through_week: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          season: number
          through_week: number
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          season?: number
          through_week?: number
          updated_at?: string
        }
        Relationships: []
      }
      nfl_player_weeks: {
        Row: {
          external_id: string
          id: string
          opponent: string
          points_ppr: number
          position: string
          season: number
          stats_json: NonNullable<Json>
          team: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          external_id: string
          id?: string
          opponent?: string
          points_ppr?: number
          position: string
          season: number
          stats_json?: NonNullable<Json>
          team?: string
          updated_at?: string
          week: number
        }
        Update: {
          external_id?: string
          id?: string
          opponent?: string
          points_ppr?: number
          position?: string
          season?: number
          stats_json?: NonNullable<Json>
          team?: string
          updated_at?: string
          week?: number
        }
        Relationships: []
      }
      nfl_players: {
        Row: {
          adp_ppr: number | null
          age: number | null
          espn_id: string | null
          external_id: string
          external_source: string
          first_name: string
          full_name: string
          headshot_url: string | null
          id: string
          injury_status: string
          is_active: boolean
          is_fantasy: boolean
          last_name: string
          nfl_team: string
          number: number | null
          position: string
          ppr_rank: number | null
          proj_ppr: number
          search_name: string
          search_rank: number | null
          status: string
          updated_at: string
          years_exp: number | null
        }
        ComputedFields: never
        Insert: {
          adp_ppr?: number | null
          age?: number | null
          espn_id?: string | null
          external_id: string
          external_source?: string
          first_name?: string
          full_name: string
          headshot_url?: string | null
          id?: string
          injury_status?: string
          is_active?: boolean
          is_fantasy?: boolean
          last_name?: string
          nfl_team?: string
          number?: number | null
          position?: string
          ppr_rank?: number | null
          proj_ppr?: number
          search_name?: string
          search_rank?: number | null
          status?: string
          updated_at?: string
          years_exp?: number | null
        }
        Update: {
          adp_ppr?: number | null
          age?: number | null
          espn_id?: string | null
          external_id?: string
          external_source?: string
          first_name?: string
          full_name?: string
          headshot_url?: string | null
          id?: string
          injury_status?: string
          is_active?: boolean
          is_fantasy?: boolean
          last_name?: string
          nfl_team?: string
          number?: number | null
          position?: string
          ppr_rank?: number | null
          proj_ppr?: number
          search_name?: string
          search_rank?: number | null
          status?: string
          updated_at?: string
          years_exp?: number | null
        }
        Relationships: []
      }
      nfl_playoff_field: {
        Row: {
          conference: string
          locked: boolean
          season: number
          seed: number
          team: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conference: string
          locked?: boolean
          season: number
          seed: number
          team: string
          updated_at?: string
        }
        Update: {
          conference?: string
          locked?: boolean
          season?: number
          seed?: number
          team?: string
          updated_at?: string
        }
        Relationships: []
      }
      nfl_state: {
        Row: {
          pulled_at: string
          raw_json: NonNullable<Json>
          season: number
          season_type: string
          sport: string
          week: number
        }
        ComputedFields: never
        Insert: {
          pulled_at?: string
          raw_json?: NonNullable<Json>
          season: number
          season_type?: string
          sport?: string
          week: number
        }
        Update: {
          pulled_at?: string
          raw_json?: NonNullable<Json>
          season?: number
          season_type?: string
          sport?: string
          week?: number
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          created_at: string
          dedupe_key: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key: string
          id?: string
        }
        Update: {
          created_at?: string
          dedupe_key?: string
          id?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          brackets: boolean
          cards: boolean
          chat_all: boolean
          chat_mentions: boolean
          daily_picks: boolean
          direct_messages: boolean
          draft: boolean
          draft_reminders: boolean
          friend_polls: boolean
          game_alerts: boolean
          games: boolean
          knockout: boolean
          lab_alerts: boolean
          league_announcements: boolean
          league_pickups: boolean
          lineup_reminders: boolean
          live_picks: boolean
          matchup_results: boolean
          matchup_swings: boolean
          player_news: boolean
          playoffs: boolean
          points: boolean
          projection_moves: boolean
          push_enabled: boolean
          quiet_end: number
          quiet_hours_enabled: boolean
          quiet_start: number
          rivalry: boolean
          roster_moves: boolean
          time_zone: string | null
          timezone_offset_minutes: number
          trades: boolean
          updated_at: string
          user_id: string
          waivers: boolean
          weekly_recap: boolean
        }
        ComputedFields: never
        Insert: {
          brackets?: boolean
          cards?: boolean
          chat_all?: boolean
          chat_mentions?: boolean
          daily_picks?: boolean
          direct_messages?: boolean
          draft?: boolean
          draft_reminders?: boolean
          friend_polls?: boolean
          game_alerts?: boolean
          games?: boolean
          knockout?: boolean
          lab_alerts?: boolean
          league_announcements?: boolean
          league_pickups?: boolean
          lineup_reminders?: boolean
          live_picks?: boolean
          matchup_results?: boolean
          matchup_swings?: boolean
          player_news?: boolean
          playoffs?: boolean
          points?: boolean
          projection_moves?: boolean
          push_enabled?: boolean
          quiet_end?: number
          quiet_hours_enabled?: boolean
          quiet_start?: number
          rivalry?: boolean
          roster_moves?: boolean
          time_zone?: string | null
          timezone_offset_minutes?: number
          trades?: boolean
          updated_at?: string
          user_id: string
          waivers?: boolean
          weekly_recap?: boolean
        }
        Update: {
          brackets?: boolean
          cards?: boolean
          chat_all?: boolean
          chat_mentions?: boolean
          daily_picks?: boolean
          direct_messages?: boolean
          draft?: boolean
          draft_reminders?: boolean
          friend_polls?: boolean
          game_alerts?: boolean
          games?: boolean
          knockout?: boolean
          lab_alerts?: boolean
          league_announcements?: boolean
          league_pickups?: boolean
          lineup_reminders?: boolean
          live_picks?: boolean
          matchup_results?: boolean
          matchup_swings?: boolean
          player_news?: boolean
          playoffs?: boolean
          points?: boolean
          projection_moves?: boolean
          push_enabled?: boolean
          quiet_end?: number
          quiet_hours_enabled?: boolean
          quiet_start?: number
          rivalry?: boolean
          roster_moves?: boolean
          time_zone?: string | null
          timezone_offset_minutes?: number
          trades?: boolean
          updated_at?: string
          user_id?: string
          waivers?: boolean
          weekly_recap?: boolean
        }
        Relationships: []
      }
      pack_boxes: {
        Row: {
          created_at: string
          day: string
          gift_from: string | null
          gift_from_name: string
          hit: string | null
          id: string
          juiced: boolean
          kind: string | null
          launch: string | null
          league_id: string | null
          luck: number
          note: string
          price: number
          seen_at: string | null
          set_id: string | null
          size: number
          unsealed_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          gift_from?: string | null
          gift_from_name?: string
          hit?: string | null
          id?: string
          juiced?: boolean
          kind?: string | null
          launch?: string | null
          league_id?: string | null
          luck?: number
          note?: string
          price: number
          seen_at?: string | null
          set_id?: string | null
          size: number
          unsealed_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          gift_from?: string | null
          gift_from_name?: string
          hit?: string | null
          id?: string
          juiced?: boolean
          kind?: string | null
          launch?: string | null
          league_id?: string | null
          luck?: number
          note?: string
          price?: number
          seen_at?: string | null
          set_id?: string | null
          size?: number
          unsealed_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      pack_gifts: {
        Row: {
          all_floor: boolean
          box_id: string | null
          created_at: string
          created_by: string | null
          floor: string | null
          id: string
          kind: string | null
          luck: number
          note: string
          opened_at: string | null
          pack_id: string | null
          pack_type: string
          target: string
          target_label: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          all_floor?: boolean
          box_id?: string | null
          created_at?: string
          created_by?: string | null
          floor?: string | null
          id?: string
          kind?: string | null
          luck?: number
          note?: string
          opened_at?: string | null
          pack_id?: string | null
          pack_type?: string
          target?: string
          target_label?: string
          user_id: string
        }
        Update: {
          all_floor?: boolean
          box_id?: string | null
          created_at?: string
          created_by?: string | null
          floor?: string | null
          id?: string
          kind?: string | null
          luck?: number
          note?: string
          opened_at?: string | null
          pack_id?: string | null
          pack_type?: string
          target?: string
          target_label?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pack_gifts_box_id_fkey"
            columns: ["box_id"]
            isOneToOne: false
            referencedRelation: "pack_boxes"
            referencedColumns: ["id"]
          },
        ]
      }
      pack_opens: {
        Row: {
          created_at: string
          day: string
          free: boolean
          gift_id: string | null
          id: string
          pack_type: string
          price: number
          results: NonNullable<Json>
          reveal: Json | null
          revealed_at: string | null
          set_id: string
          sport: string
          target: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          free?: boolean
          gift_id?: string | null
          id?: string
          pack_type?: string
          price?: number
          results?: NonNullable<Json>
          reveal?: Json | null
          revealed_at?: string | null
          set_id: string
          sport: string
          target?: string
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          free?: boolean
          gift_id?: string | null
          id?: string
          pack_type?: string
          price?: number
          results?: NonNullable<Json>
          reveal?: Json | null
          revealed_at?: string | null
          set_id?: string
          sport?: string
          target?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pack_opens_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "card_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      pack_reward_log: {
        Row: {
          created_at: string
          floor: string | null
          kind: string
          ref: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          floor?: string | null
          kind: string
          ref: string
          source: string
          user_id: string
        }
        Update: {
          created_at?: string
          floor?: string | null
          kind?: string
          ref?: string
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      perf_samples: {
        Row: {
          at: string
          build_ms: number | null
          detail: Json | null
          id: number
          league_id: string | null
          ms: number
          path: string | null
          screen: string
          source: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          build_ms?: number | null
          detail?: Json | null
          id?: number
          league_id?: string | null
          ms: number
          path?: string | null
          screen: string
          source: string
        }
        Update: {
          at?: string
          build_ms?: number | null
          detail?: Json | null
          id?: number
          league_id?: string | null
          ms?: number
          path?: string | null
          screen?: string
          source?: string
        }
        Relationships: []
      }
      pff_season_cache: {
        Row: {
          data: NonNullable<Json>
          league: string
          season: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          data?: NonNullable<Json>
          league: string
          season: number
          updated_at?: string
        }
        Update: {
          data?: NonNullable<Json>
          league?: string
          season?: number
          updated_at?: string
        }
        Relationships: []
      }
      pff_team_weekly: {
        Row: {
          league: string
          season: number
          stats: NonNullable<Json>
          team: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          league: string
          season: number
          stats?: NonNullable<Json>
          team: string
          updated_at?: string
          week: number
        }
        Update: {
          league?: string
          season?: number
          stats?: NonNullable<Json>
          team?: string
          updated_at?: string
          week?: number
        }
        Relationships: []
      }
      pff_weekly: {
        Row: {
          espn_id: string | null
          league: string
          pff_id: number
          player_name: string | null
          position: string | null
          season: number
          stats: NonNullable<Json>
          team: string | null
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          espn_id?: string | null
          league: string
          pff_id: number
          player_name?: string | null
          position?: string | null
          season: number
          stats?: NonNullable<Json>
          team?: string | null
          updated_at?: string
          week: number
        }
        Update: {
          espn_id?: string | null
          league?: string
          pff_id?: number
          player_name?: string | null
          position?: string | null
          season?: number
          stats?: NonNullable<Json>
          team?: string | null
          updated_at?: string
          week?: number
        }
        Relationships: []
      }
      player_contracts: {
        Row: {
          dead_cap: number
          id: string
          league_id: string
          player_id: string
          salary: number
          signed_season: number | null
          status: string
          team_id: string
          updated_at: string
          years_remaining: number
        }
        ComputedFields: never
        Insert: {
          dead_cap?: number
          id?: string
          league_id: string
          player_id: string
          salary?: number
          signed_season?: number | null
          status?: string
          team_id: string
          updated_at?: string
          years_remaining?: number
        }
        Update: {
          dead_cap?: number
          id?: string
          league_id?: string
          player_id?: string
          salary?: number
          signed_season?: number | null
          status?: string
          team_id?: string
          updated_at?: string
          years_remaining?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_contracts_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_contracts_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      player_game_scores: {
        Row: {
          athlete_id: string
          athlete_name: string
          bb_score: number
          bb_version: number
          components: NonNullable<Json>
          external_game_id: string
          game_date: string
          headline: string
          id: string
          impact: number
          is_final: boolean
          pos_group: string
          position: string
          role: string
          sport: string
          stat_line: NonNullable<Json>
          team_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          athlete_name?: string
          bb_score?: number
          bb_version?: number
          components?: NonNullable<Json>
          external_game_id: string
          game_date: string
          headline?: string
          id?: string
          impact?: number
          is_final?: boolean
          pos_group?: string
          position?: string
          role?: string
          sport: string
          stat_line?: NonNullable<Json>
          team_code?: string
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          athlete_name?: string
          bb_score?: number
          bb_version?: number
          components?: NonNullable<Json>
          external_game_id?: string
          game_date?: string
          headline?: string
          id?: string
          impact?: number
          is_final?: boolean
          pos_group?: string
          position?: string
          role?: string
          sport?: string
          stat_line?: NonNullable<Json>
          team_code?: string
          updated_at?: string
        }
        Relationships: []
      }
      player_injury_alert_state: {
        Row: {
          last_alerted_at: string
          last_headline: string
          last_status: string
          player_id: string
        }
        ComputedFields: never
        Insert: {
          last_alerted_at?: string
          last_headline?: string
          last_status: string
          player_id: string
        }
        Update: {
          last_alerted_at?: string
          last_headline?: string
          last_status?: string
          player_id?: string
        }
        Relationships: []
      }
      player_moment_backfill: {
        Row: {
          athlete_id: string
          done: number
          lease_until: string | null
          listed_at: string | null
          queue: NonNullable<Json>
          sport: string
          status: string
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          done?: number
          lease_until?: string | null
          listed_at?: string | null
          queue?: NonNullable<Json>
          sport: string
          status?: string
          total?: number
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          done?: number
          lease_until?: string | null
          listed_at?: string | null
          queue?: NonNullable<Json>
          sport?: string
          status?: string
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      player_moment_state: {
        Row: {
          athlete_id: string
          athlete_name: string
          best_streak: number
          current_streak: number
          evidence: NonNullable<Json>
          last_game_date: string | null
          last_game_id: string | null
          rule_id: string
          season: number
          season_total: number
          sport: string
          team_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          athlete_name?: string
          best_streak?: number
          current_streak?: number
          evidence?: NonNullable<Json>
          last_game_date?: string | null
          last_game_id?: string | null
          rule_id: string
          season: number
          season_total?: number
          sport: string
          team_code?: string
          updated_at?: string
        }
        Update: {
          athlete_id?: string
          athlete_name?: string
          best_streak?: number
          current_streak?: number
          evidence?: NonNullable<Json>
          last_game_date?: string | null
          last_game_id?: string | null
          rule_id?: string
          season?: number
          season_total?: number
          sport?: string
          team_code?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_moment_state_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "sports_achievement_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      player_news: {
        Row: {
          fetched_at: string
          id: string
          items: NonNullable<Json>
          player_id: string
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          id?: string
          items?: NonNullable<Json>
          player_id: string
        }
        Update: {
          fetched_at?: string
          id?: string
          items?: NonNullable<Json>
          player_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_news_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_news_follows: {
        Row: {
          created_at: string
          id: string
          player_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          player_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_news_follows_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_projections: {
        Row: {
          id: string
          player_id: string
          proj_half_ppr: number
          proj_ppr: number
          proj_std: number
          season: number
          season_type: string
          stats_json: NonNullable<Json>
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          player_id: string
          proj_half_ppr?: number
          proj_ppr?: number
          proj_std?: number
          season: number
          season_type?: string
          stats_json?: NonNullable<Json>
          updated_at?: string
          week: number
        }
        Update: {
          id?: string
          player_id?: string
          proj_half_ppr?: number
          proj_ppr?: number
          proj_std?: number
          season?: number
          season_type?: string
          stats_json?: NonNullable<Json>
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_projections_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_projections_app: {
        Row: {
          confidence: string
          contributions: NonNullable<Json>
          model_version: string
          opponent: string
          player_id: string
          points_ppr: number
          position: string
          season: number
          stats_json: NonNullable<Json>
          team: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          confidence?: string
          contributions?: NonNullable<Json>
          model_version?: string
          opponent?: string
          player_id: string
          points_ppr?: number
          position?: string
          season: number
          stats_json?: NonNullable<Json>
          team?: string
          updated_at?: string
          week: number
        }
        Update: {
          confidence?: string
          contributions?: NonNullable<Json>
          model_version?: string
          opponent?: string
          player_id?: string
          points_ppr?: number
          position?: string
          season?: number
          stats_json?: NonNullable<Json>
          team?: string
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_projections_app_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_rank_snapshots: {
        Row: {
          created_at: string
          engine_rank: number | null
          player_id: string
          position: string
          season: number
          source_rank: number | null
          week: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          engine_rank?: number | null
          player_id: string
          position?: string
          season: number
          source_rank?: number | null
          week: number
        }
        Update: {
          created_at?: string
          engine_rank?: number | null
          player_id?: string
          position?: string
          season?: number
          source_rank?: number | null
          week?: number
        }
        Relationships: []
      }
      player_ranking_snapshots: {
        Row: {
          created_at: string
          id: string
          label: string
          player_count: number
          players: NonNullable<Json>
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string
          player_count?: number
          players?: NonNullable<Json>
          source?: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          player_count?: number
          players?: NonNullable<Json>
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
        ComputedFields: never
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
      player_stats: {
        Row: {
          id: string
          player_id: string
          pts_half_ppr: number
          pts_ppr: number
          pts_std: number
          season: number
          season_type: string
          source: string
          stats_json: NonNullable<Json>
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          player_id: string
          pts_half_ppr?: number
          pts_ppr?: number
          pts_std?: number
          season: number
          season_type?: string
          source?: string
          stats_json?: NonNullable<Json>
          updated_at?: string
          week: number
        }
        Update: {
          id?: string
          player_id?: string
          pts_half_ppr?: number
          pts_ppr?: number
          pts_std?: number
          season?: number
          season_type?: string
          source?: string
          stats_json?: NonNullable<Json>
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_usage_weekly: {
        Row: {
          air_yards: number
          carries: number
          opponent: string
          pass_attempts: number
          played: boolean
          player_id: string
          points_ppr: number
          position: string
          rz_carries: number
          rz_targets: number
          season: number
          snap_share: number
          snaps: number
          stats_json: NonNullable<Json>
          targets: number
          team: string
          team_snaps: number
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          air_yards?: number
          carries?: number
          opponent?: string
          pass_attempts?: number
          played?: boolean
          player_id: string
          points_ppr?: number
          position?: string
          rz_carries?: number
          rz_targets?: number
          season: number
          snap_share?: number
          snaps?: number
          stats_json?: NonNullable<Json>
          targets?: number
          team?: string
          team_snaps?: number
          updated_at?: string
          week: number
        }
        Update: {
          air_yards?: number
          carries?: number
          opponent?: string
          pass_attempts?: number
          played?: boolean
          player_id?: string
          points_ppr?: number
          position?: string
          rz_carries?: number
          rz_targets?: number
          season?: number
          snap_share?: number
          snaps?: number
          stats_json?: NonNullable<Json>
          targets?: number
          team?: string
          team_snaps?: number
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_usage_weekly_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      player_watchlist: {
        Row: {
          created_at: string
          id: string
          league_id: string
          note: string | null
          player_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id: string
          note?: string | null
          player_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string
          note?: string | null
          player_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_watchlist_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_watchlist_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      playoff_seeds: {
        Row: {
          bracket: string
          created_at: string
          id: string
          league_id: string
          season: number
          seed: number
          team_id: string
        }
        ComputedFields: never
        Insert: {
          bracket?: string
          created_at?: string
          id?: string
          league_id: string
          season: number
          seed: number
          team_id: string
        }
        Update: {
          bracket?: string
          created_at?: string
          id?: string
          league_id?: string
          season?: number
          seed?: number
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playoff_seeds_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "playoff_seeds_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      points_progress: {
        Row: {
          best_streak: number
          bonus_packs: number
          created_at: string
          last_day: string | null
          level_paid: number
          level_points_paid: number
          relaunch_paid: boolean
          streak: number
          streak_savers: number
          updated_at: string
          user_id: string
          vault_packs: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          best_streak?: number
          bonus_packs?: number
          created_at?: string
          last_day?: string | null
          level_paid?: number
          level_points_paid?: number
          relaunch_paid?: boolean
          streak?: number
          streak_savers?: number
          updated_at?: string
          user_id: string
          vault_packs?: NonNullable<Json>
        }
        Update: {
          best_streak?: number
          bonus_packs?: number
          created_at?: string
          last_day?: string | null
          level_paid?: number
          level_points_paid?: number
          relaunch_paid?: boolean
          streak?: number
          streak_savers?: number
          updated_at?: string
          user_id?: string
          vault_packs?: NonNullable<Json>
        }
        Relationships: []
      }
      points_vault_opens: {
        Row: {
          created_at: string
          day: string
          floor: string
          id: string
          pack_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          floor: string
          id?: string
          pack_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          day?: string
          floor?: string
          id?: string
          pack_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      positional_ranking_editions: {
        Row: {
          created_at: string
          id: string
          intro: string
          is_published: boolean
          label: string
          league_id: string | null
          season: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          intro?: string
          is_published?: boolean
          label?: string
          league_id?: string | null
          season: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          intro?: string
          is_published?: boolean
          label?: string
          league_id?: string | null
          season?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "positional_ranking_editions_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
      post_queue: {
        Row: {
          attempts: number
          buffer_post_id: string | null
          caption: string
          checks: Json | null
          claimed_at: string | null
          created_at: string
          data: Json | null
          day: string
          error: string | null
          facts: Json | null
          format: string
          id: string
          kind: string
          media_path: string | null
          media_url: string | null
          platform: string
          post_at: string
          post_url: string | null
          posted_at: string | null
          slot: number
          sport: string
          status: string
          template: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          buffer_post_id?: string | null
          caption?: string
          checks?: Json | null
          claimed_at?: string | null
          created_at?: string
          data?: Json | null
          day: string
          error?: string | null
          facts?: Json | null
          format: string
          id?: string
          kind: string
          media_path?: string | null
          media_url?: string | null
          platform: string
          post_at: string
          post_url?: string | null
          posted_at?: string | null
          slot: number
          sport?: string
          status?: string
          template: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          buffer_post_id?: string | null
          caption?: string
          checks?: Json | null
          claimed_at?: string | null
          created_at?: string
          data?: Json | null
          day?: string
          error?: string | null
          facts?: Json | null
          format?: string
          id?: string
          kind?: string
          media_path?: string | null
          media_url?: string | null
          platform?: string
          post_at?: string
          post_url?: string | null
          posted_at?: string | null
          slot?: number
          sport?: string
          status?: string
          template?: string
          updated_at?: string
        }
        Relationships: []
      }
      postseason_cache: {
        Row: {
          payload: NonNullable<Json>
          season: number
          sport: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          payload: NonNullable<Json>
          season: number
          sport: string
          updated_at?: string
        }
        Update: {
          payload?: NonNullable<Json>
          season?: number
          sport?: string
          updated_at?: string
        }
        Relationships: []
      }
      power_ranking_entries: {
        Row: {
          id: string
          note: string
          rank: number
          stats: Json | null
          team_id: string
          week_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          note?: string
          rank: number
          stats?: Json | null
          team_id: string
          week_id: string
        }
        Update: {
          id?: string
          note?: string
          rank?: number
          stats?: Json | null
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
          auto_generated: boolean
          created_at: string
          id: string
          intro: string
          league_id: string | null
          season: number
          week: number
        }
        ComputedFields: never
        Insert: {
          auto_generated?: boolean
          created_at?: string
          id?: string
          intro?: string
          league_id?: string | null
          season: number
          week: number
        }
        Update: {
          auto_generated?: boolean
          created_at?: string
          id?: string
          intro?: string
          league_id?: string | null
          season?: number
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "power_ranking_weeks_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      predict_ledger: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          id: string
          reason: string
          ref_id: string
          ref_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          id?: string
          reason: string
          ref_id?: string
          ref_type?: string
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          id?: string
          reason?: string
          ref_id?: string
          ref_type?: string
          user_id?: string
        }
        Relationships: []
      }
      predict_markets: {
        Row: {
          created_at: string
          external_game_id: string
          game_id: string | null
          graded_at: string | null
          id: string
          kind: string
          line: number | null
          lock_at: string
          mult_a: number
          mult_b: number
          player_id: string
          player_name: string
          result_side: string
          settle_value: number | null
          side_a: string
          side_a_key: string
          side_b: string
          side_b_key: string
          sport: string
          stat_key: string
          status: string
          subtitle: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          external_game_id?: string
          game_id?: string | null
          graded_at?: string | null
          id?: string
          kind: string
          line?: number | null
          lock_at: string
          mult_a?: number
          mult_b?: number
          player_id?: string
          player_name?: string
          result_side?: string
          settle_value?: number | null
          side_a: string
          side_a_key?: string
          side_b: string
          side_b_key?: string
          sport: string
          stat_key?: string
          status?: string
          subtitle?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          external_game_id?: string
          game_id?: string | null
          graded_at?: string | null
          id?: string
          kind?: string
          line?: number | null
          lock_at?: string
          mult_a?: number
          mult_b?: number
          player_id?: string
          player_name?: string
          result_side?: string
          settle_value?: number | null
          side_a?: string
          side_a_key?: string
          side_b?: string
          side_b_key?: string
          sport?: string
          stat_key?: string
          status?: string
          subtitle?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "predict_markets_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "sport_games"
            referencedColumns: ["id"]
          },
        ]
      }
      predict_mini_daily: {
        Row: {
          entries_used: number
          game_type: string
          run_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          entries_used?: number
          game_type: string
          run_date: string
          user_id: string
        }
        Update: {
          entries_used?: number
          game_type?: string
          run_date?: string
          user_id?: string
        }
        Relationships: []
      }
      predict_mini_meta: {
        Row: {
          last_play_date: string | null
          play_milestones: NonNullable<Json>
          play_streak_days: number
          streak_game_best: number
          streak_game_count: number
          streak_last_date: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_play_date?: string | null
          play_milestones?: NonNullable<Json>
          play_streak_days?: number
          streak_game_best?: number
          streak_game_count?: number
          streak_last_date?: string | null
          user_id: string
        }
        Update: {
          last_play_date?: string | null
          play_milestones?: NonNullable<Json>
          play_streak_days?: number
          streak_game_best?: number
          streak_game_count?: number
          streak_last_date?: string | null
          user_id?: string
        }
        Relationships: []
      }
      predict_mini_runs: {
        Row: {
          answers: NonNullable<Json>
          capped: boolean
          correct: number
          created_at: string
          entry_fee: number
          game_type: string
          graded_at: string | null
          id: string
          league_id: string | null
          lock_at: string | null
          locked_at: string | null
          paid: number
          prompt: NonNullable<Json>
          pts_delta: number
          run_date: string
          status: string
          streak_after: number | null
          total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          capped?: boolean
          correct?: number
          created_at?: string
          entry_fee?: number
          game_type: string
          graded_at?: string | null
          id?: string
          league_id?: string | null
          lock_at?: string | null
          locked_at?: string | null
          paid?: number
          prompt?: NonNullable<Json>
          pts_delta?: number
          run_date?: string
          status?: string
          streak_after?: number | null
          total?: number
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          capped?: boolean
          correct?: number
          created_at?: string
          entry_fee?: number
          game_type?: string
          graded_at?: string | null
          id?: string
          league_id?: string | null
          lock_at?: string | null
          locked_at?: string | null
          paid?: number
          prompt?: NonNullable<Json>
          pts_delta?: number
          run_date?: string
          status?: string
          streak_after?: number | null
          total?: number
          user_id?: string
        }
        Relationships: []
      }
      predict_picks: {
        Row: {
          boost: number
          created_at: string
          graded_at: string | null
          id: string
          kind: string
          market_id: string
          mode: string
          multiplier: number
          potential_return: number
          pts_delta: number
          result: string
          rewardable: boolean
          side: string
          side_label: string
          sport: string
          stake: number
          status: string
          streak_after: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          boost?: number
          created_at?: string
          graded_at?: string | null
          id?: string
          kind?: string
          market_id: string
          mode: string
          multiplier?: number
          potential_return?: number
          pts_delta?: number
          result?: string
          rewardable?: boolean
          side: string
          side_label?: string
          sport?: string
          stake?: number
          status?: string
          streak_after?: number
          user_id: string
        }
        Update: {
          boost?: number
          created_at?: string
          graded_at?: string | null
          id?: string
          kind?: string
          market_id?: string
          mode?: string
          multiplier?: number
          potential_return?: number
          pts_delta?: number
          result?: string
          rewardable?: boolean
          side?: string
          side_label?: string
          sport?: string
          stake?: number
          status?: string
          streak_after?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "predict_picks_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "predict_markets"
            referencedColumns: ["id"]
          },
        ]
      }
      predict_shop_items: {
        Row: {
          active: boolean
          blurb: string
          cost: number
          kind: string
          name: string
          payload: NonNullable<Json>
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          blurb?: string
          cost: number
          kind: string
          name: string
          payload?: NonNullable<Json>
          slug: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          blurb?: string
          cost?: number
          kind?: string
          name?: string
          payload?: NonNullable<Json>
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      predict_trivia: {
        Row: {
          active: boolean
          answer: number
          choices: NonNullable<Json>
          id: string
          question: string
          sport: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          answer: number
          choices: NonNullable<Json>
          id?: string
          question: string
          sport?: string
        }
        Update: {
          active?: boolean
          answer?: number
          choices?: NonNullable<Json>
          id?: string
          question?: string
          sport?: string
        }
        Relationships: []
      }
      predict_user_items: {
        Row: {
          acquired_at: string
          equipped: boolean
          item_slug: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          equipped?: boolean
          item_slug: string
          user_id: string
        }
        Update: {
          acquired_at?: string
          equipped?: boolean
          item_slug?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "predict_user_items_item_slug_fkey"
            columns: ["item_slug"]
            isOneToOne: false
            referencedRelation: "predict_shop_items"
            referencedColumns: ["slug"]
          },
        ]
      }
      predict_wallets: {
        Row: {
          age_ack: boolean
          balance: number
          best_free_streak: number
          best_play_streak: number
          checkin_streak: number
          created_at: string
          daily_date: string | null
          daily_earned: number
          daily_free_rewarded: number
          daily_overflow: number
          daily_play_count: number
          daily_risked: number
          daily_watch_pts: number
          free_milestones: NonNullable<Json>
          free_streak: number
          last_checkin_date: string | null
          lifetime_earned: number
          lifetime_spent: number
          onboarded: boolean
          play_streak: number
          user_id: string
          watch_seconds: number
        }
        ComputedFields: never
        Insert: {
          age_ack?: boolean
          balance?: number
          best_free_streak?: number
          best_play_streak?: number
          checkin_streak?: number
          created_at?: string
          daily_date?: string | null
          daily_earned?: number
          daily_free_rewarded?: number
          daily_overflow?: number
          daily_play_count?: number
          daily_risked?: number
          daily_watch_pts?: number
          free_milestones?: NonNullable<Json>
          free_streak?: number
          last_checkin_date?: string | null
          lifetime_earned?: number
          lifetime_spent?: number
          onboarded?: boolean
          play_streak?: number
          user_id: string
          watch_seconds?: number
        }
        Update: {
          age_ack?: boolean
          balance?: number
          best_free_streak?: number
          best_play_streak?: number
          checkin_streak?: number
          created_at?: string
          daily_date?: string | null
          daily_earned?: number
          daily_free_rewarded?: number
          daily_overflow?: number
          daily_play_count?: number
          daily_risked?: number
          daily_watch_pts?: number
          free_milestones?: NonNullable<Json>
          free_streak?: number
          last_checkin_date?: string | null
          lifetime_earned?: number
          lifetime_spent?: number
          onboarded?: boolean
          play_streak?: number
          user_id?: string
          watch_seconds?: number
        }
        Relationships: []
      }
      profile_honors: {
        Row: {
          citation: string
          granted_at: string
          granted_by: string
          honor_key: string
          revoked_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          citation?: string
          granted_at?: string
          granted_by: string
          honor_key: string
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          citation?: string
          granted_at?: string
          granted_by?: string
          honor_key?: string
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profile_honors_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          activity_visibility: string
          allow_messages_from: string
          avatar_path: string | null
          banner_path: string | null
          bio: string | null
          created_at: string
          display_density: string
          display_name: string
          espn_team_id: number | null
          favorite_nfl_team: string | null
          favorite_teams: NonNullable<Json>
          featured_players: NonNullable<Json>
          hide_profile_details: boolean
          hide_public_picks: boolean
          last_seen_at: string | null
          leagues_visibility: string
          location: string | null
          preferred_sports: string[]
          profile_accent: string
          profile_background: string
          social_visibility: string
          stats_visibility: string
          stubs_showcase: boolean
          terms_accepted_at: string | null
          updated_at: string
          user_id: string
          username: string
          username_changed_at: string | null
          username_key: string
          username_locked: boolean
        }
        ComputedFields: never
        Insert: {
          activity_visibility?: string
          allow_messages_from?: string
          avatar_path?: string | null
          banner_path?: string | null
          bio?: string | null
          created_at?: string
          display_density?: string
          display_name?: string
          espn_team_id?: number | null
          favorite_nfl_team?: string | null
          favorite_teams?: NonNullable<Json>
          featured_players?: NonNullable<Json>
          hide_profile_details?: boolean
          hide_public_picks?: boolean
          last_seen_at?: string | null
          leagues_visibility?: string
          location?: string | null
          preferred_sports?: string[]
          profile_accent?: string
          profile_background?: string
          social_visibility?: string
          stats_visibility?: string
          stubs_showcase?: boolean
          terms_accepted_at?: string | null
          updated_at?: string
          user_id: string
          username: string
          username_changed_at?: string | null
          username_key: string
          username_locked?: boolean
        }
        Update: {
          activity_visibility?: string
          allow_messages_from?: string
          avatar_path?: string | null
          banner_path?: string | null
          bio?: string | null
          created_at?: string
          display_density?: string
          display_name?: string
          espn_team_id?: number | null
          favorite_nfl_team?: string | null
          favorite_teams?: NonNullable<Json>
          featured_players?: NonNullable<Json>
          hide_profile_details?: boolean
          hide_public_picks?: boolean
          last_seen_at?: string | null
          leagues_visibility?: string
          location?: string | null
          preferred_sports?: string[]
          profile_accent?: string
          profile_background?: string
          social_visibility?: string
          stats_visibility?: string
          stubs_showcase?: boolean
          terms_accepted_at?: string | null
          updated_at?: string
          user_id?: string
          username?: string
          username_changed_at?: string | null
          username_key?: string
          username_locked?: boolean
        }
        Relationships: []
      }
      projection_accuracy_runs: {
        Row: {
          avg_bias: number
          computed_at: string
          hit_rate_3: number
          id: string
          mae: number
          partial: boolean
          rmse: number
          sample_size: number
          season: number
          source: string
          week: number
        }
        ComputedFields: never
        Insert: {
          avg_bias?: number
          computed_at?: string
          hit_rate_3?: number
          id?: string
          mae?: number
          partial?: boolean
          rmse?: number
          sample_size?: number
          season: number
          source: string
          week: number
        }
        Update: {
          avg_bias?: number
          computed_at?: string
          hit_rate_3?: number
          id?: string
          mae?: number
          partial?: boolean
          rmse?: number
          sample_size?: number
          season?: number
          source?: string
          week?: number
        }
        Relationships: []
      }
      projection_model_config: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      projection_model_params: {
        Row: {
          accepted: boolean
          anchor_weight: number
          baseline_mae: number | null
          bias: number
          created_at: string
          fitted_mae: number | null
          matchup_weight: number
          position: string
          prior_strength: number
          sample_size: number
          season: number
          stretch: number
          total_weight: number
          week: number
          window_weeks: number
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean
          anchor_weight?: number
          baseline_mae?: number | null
          bias?: number
          created_at?: string
          fitted_mae?: number | null
          matchup_weight?: number
          position: string
          prior_strength?: number
          sample_size?: number
          season: number
          stretch?: number
          total_weight?: number
          week: number
          window_weeks?: number
        }
        Update: {
          accepted?: boolean
          anchor_weight?: number
          baseline_mae?: number | null
          bias?: number
          created_at?: string
          fitted_mae?: number | null
          matchup_weight?: number
          position?: string
          prior_strength?: number
          sample_size?: number
          season?: number
          stretch?: number
          total_weight?: number
          week?: number
          window_weeks?: number
        }
        Relationships: []
      }
      projection_move_runs: {
        Row: {
          after_at: string | null
          before_at: string | null
          before_source: string | null
          final_at: string | null
          notified_at: string | null
          pending_teams: string[]
          season: number
          week: number
        }
        ComputedFields: never
        Insert: {
          after_at?: string | null
          before_at?: string | null
          before_source?: string | null
          final_at?: string | null
          notified_at?: string | null
          pending_teams?: string[]
          season: number
          week: number
        }
        Update: {
          after_at?: string | null
          before_at?: string | null
          before_source?: string | null
          final_at?: string | null
          notified_at?: string | null
          pending_teams?: string[]
          season?: number
          week?: number
        }
        Relationships: []
      }
      projection_move_snaps: {
        Row: {
          app_known: boolean
          app_stats: Json | null
          contributions: Json | null
          feed_stats: Json | null
          injury: string
          opponent: string
          player_id: string
          position: string
          saved_at: string
          season: number
          stage: string
          team: string
          week: number
        }
        ComputedFields: never
        Insert: {
          app_known?: boolean
          app_stats?: Json | null
          contributions?: Json | null
          feed_stats?: Json | null
          injury?: string
          opponent?: string
          player_id: string
          position?: string
          saved_at?: string
          season: number
          stage: string
          team?: string
          week: number
        }
        Update: {
          app_known?: boolean
          app_stats?: Json | null
          contributions?: Json | null
          feed_stats?: Json | null
          injury?: string
          opponent?: string
          player_id?: string
          position?: string
          saved_at?: string
          season?: number
          stage?: string
          team?: string
          week?: number
        }
        Relationships: []
      }
      prospect_pff: {
        Row: {
          games: number
          matched_by: string
          pff_id: number
          prospect_id: string
          season: number
          stats: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          games?: number
          matched_by: string
          pff_id: number
          prospect_id: string
          season: number
          stats?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          games?: number
          matched_by?: string
          pff_id?: number
          prospect_id?: string
          season?: number
          stats?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospect_pff_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_rank_history: {
        Row: {
          board_rank: number | null
          day: string
          mock_pick: number | null
          mock_team: string | null
          prospect_id: string
        }
        ComputedFields: never
        Insert: {
          board_rank?: number | null
          day: string
          mock_pick?: number | null
          mock_team?: string | null
          prospect_id: string
        }
        Update: {
          board_rank?: number | null
          day?: string
          mock_pick?: number | null
          mock_team?: string | null
          prospect_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospect_rank_history_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: false
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_reports: {
        Row: {
          body: NonNullable<Json>
          facts_hash: string
          model: string
          prospect_id: string
          written_at: string
        }
        ComputedFields: never
        Insert: {
          body: NonNullable<Json>
          facts_hash: string
          model?: string
          prospect_id: string
          written_at?: string
        }
        Update: {
          body?: NonNullable<Json>
          facts_hash?: string
          model?: string
          prospect_id?: string
          written_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospect_reports_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: true
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      prospect_research: {
        Row: {
          body: NonNullable<Json>
          prospect_id: string
          researched_at: string
        }
        ComputedFields: never
        Insert: {
          body: NonNullable<Json>
          prospect_id: string
          researched_at?: string
        }
        Update: {
          body?: NonNullable<Json>
          prospect_id?: string
          researched_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospect_research_prospect_id_fkey"
            columns: ["prospect_id"]
            isOneToOne: true
            referencedRelation: "prospects"
            referencedColumns: ["id"]
          },
        ]
      }
      prospects: {
        Row: {
          athlete_id: string | null
          bio: NonNullable<Json>
          board_rank: number | null
          created_at: string
          draft_year: number
          espn_id: string
          game_log: NonNullable<Json>
          id: string
          info: NonNullable<Json>
          name: string
          on_board: boolean
          position: string
          school: string
          sport: string
          stats: NonNullable<Json>
          stats_at: string | null
          tried_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id?: string | null
          bio?: NonNullable<Json>
          board_rank?: number | null
          created_at?: string
          draft_year: number
          espn_id: string
          game_log?: NonNullable<Json>
          id?: string
          info?: NonNullable<Json>
          name: string
          on_board?: boolean
          position?: string
          school?: string
          sport: string
          stats?: NonNullable<Json>
          stats_at?: string | null
          tried_at?: string | null
          updated_at?: string
        }
        Update: {
          athlete_id?: string | null
          bio?: NonNullable<Json>
          board_rank?: number | null
          created_at?: string
          draft_year?: number
          espn_id?: string
          game_log?: NonNullable<Json>
          id?: string
          info?: NonNullable<Json>
          name?: string
          on_board?: boolean
          position?: string
          school?: string
          sport?: string
          stats?: NonNullable<Json>
          stats_at?: string | null
          tried_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      public_lab_snapshots: {
        Row: {
          built_at: string
          intel: NonNullable<Json>
          pool: NonNullable<Json>
          preset: string
        }
        ComputedFields: never
        Insert: {
          built_at?: string
          intel: NonNullable<Json>
          pool: NonNullable<Json>
          preset: string
        }
        Update: {
          built_at?: string
          intel?: NonNullable<Json>
          pool?: NonNullable<Json>
          preset?: string
        }
        Relationships: []
      }
      push_device_tokens: {
        Row: {
          created_at: string
          id: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          platform?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ranking_board_entries: {
        Row: {
          id: string
          note: string
          overall_rank: number
          player_id: string
          position: string
          position_rank: number
          prev_overall_rank: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          note?: string
          overall_rank: number
          player_id: string
          position?: string
          position_rank?: number
          prev_overall_rank?: number | null
          updated_at?: string
        }
        Update: {
          id?: string
          note?: string
          overall_rank?: number
          player_id?: string
          position?: string
          position_rank?: number
          prev_overall_rank?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ranking_board_entries_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_hits: {
        Row: {
          hit_at: string
          key: string
        }
        ComputedFields: never
        Insert: {
          hit_at?: string
          key: string
        }
        Update: {
          hit_at?: string
          key?: string
        }
        Relationships: []
      }
      rebuild_league_seats: {
        Row: {
          created_at: string
          league_id: string
          ready: boolean
          state: NonNullable<Json>
          team: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          league_id: string
          ready?: boolean
          state?: NonNullable<Json>
          team: number
          user_id: string
        }
        Update: {
          created_at?: string
          league_id?: string
          ready?: boolean
          state?: NonNullable<Json>
          team?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rebuild_league_seats_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "rebuild_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      rebuild_league_trades: {
        Row: {
          created_at: string
          deal: NonNullable<Json>
          from_team: number
          id: string
          league_id: string
          to_team: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal: NonNullable<Json>
          from_team: number
          id?: string
          league_id: string
          to_team: number
        }
        Update: {
          created_at?: string
          deal?: NonNullable<Json>
          from_team?: number
          id?: string
          league_id?: string
          to_team?: number
        }
        Relationships: [
          {
            foreignKeyName: "rebuild_league_trades_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "rebuild_leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      rebuild_leagues: {
        Row: {
          code: string
          created_at: string
          host: string
          host_team: number
          id: string
          info: NonNullable<Json>
          name: string
          rev: number
          save: string
          sport: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          host: string
          host_team: number
          id?: string
          info?: NonNullable<Json>
          name: string
          rev?: number
          save: string
          sport?: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          host?: string
          host_team?: number
          id?: string
          info?: NonNullable<Json>
          name?: string
          rev?: number
          save?: string
          sport?: string
          updated_at?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          referred_user_id: string
          referrer_user_id: string
          rewarded_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          referred_user_id: string
          referrer_user_id: string
          rewarded_at?: string | null
        }
        Update: {
          created_at?: string
          referred_user_id?: string
          referrer_user_id?: string
          rewarded_at?: string | null
        }
        Relationships: []
      }
      rookie_class: {
        Row: {
          class_rank: number | null
          id: string
          name: string
          nfl_team: string | null
          notes: string | null
          player_id: string
          position: string | null
          season: number
          source: string
          tier: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_rank?: number | null
          id?: string
          name: string
          nfl_team?: string | null
          notes?: string | null
          player_id: string
          position?: string | null
          season: number
          source?: string
          tier?: string | null
          updated_at?: string
        }
        Update: {
          class_rank?: number | null
          id?: string
          name?: string
          nfl_team?: string | null
          notes?: string | null
          player_id?: string
          position?: string | null
          season?: number
          source?: string
          tier?: string | null
          updated_at?: string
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
        ComputedFields: never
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
      roster_spots: {
        Row: {
          acquired_at: string
          acquisition: string
          id: string
          league_id: string
          player_id: string
          team_id: string
          trade_block: boolean
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          acquisition?: string
          id?: string
          league_id: string
          player_id: string
          team_id: string
          trade_block?: boolean
        }
        Update: {
          acquired_at?: string
          acquisition?: string
          id?: string
          league_id?: string
          player_id?: string
          team_id?: string
          trade_block?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "roster_spots_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_spots_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "roster_spots_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      rules_sections: {
        Row: {
          body: string
          created_at: string
          id: string
          league_id: string | null
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          league_id?: string | null
          sort_order?: number
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          league_id?: string | null
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "rules_sections_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      schedule_matchups: {
        Row: {
          away_seed: number | null
          away_team_id: string
          home_seed: number | null
          home_team_id: string
          id: string
          is_playoff: boolean
          league_id: string
          round_name: string | null
          week: number
        }
        ComputedFields: never
        Insert: {
          away_seed?: number | null
          away_team_id: string
          home_seed?: number | null
          home_team_id: string
          id?: string
          is_playoff?: boolean
          league_id: string
          round_name?: string | null
          week: number
        }
        Update: {
          away_seed?: number | null
          away_team_id?: string
          home_seed?: number | null
          home_team_id?: string
          id?: string
          is_playoff?: boolean
          league_id?: string
          round_name?: string | null
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "schedule_matchups_away_team_id_fkey"
            columns: ["away_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_matchups_home_team_id_fkey"
            columns: ["home_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "schedule_matchups_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      scored_plays: {
        Row: {
          athlete_id: string
          athlete_name: string
          away_score: number | null
          clock: string
          competition: string
          created_at: string
          game_date: string
          game_id: string
          home_score: number | null
          id: string
          is_postseason: boolean
          opponent_code: string
          period_label: string
          play_score: number
          season: number | null
          sequence: number
          sport: string
          stakes_label: string
          tags: string[]
          team_code: string
          text: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          athlete_name?: string
          away_score?: number | null
          clock?: string
          competition?: string
          created_at?: string
          game_date: string
          game_id: string
          home_score?: number | null
          id?: string
          is_postseason?: boolean
          opponent_code?: string
          period_label?: string
          play_score: number
          season?: number | null
          sequence: number
          sport: string
          stakes_label?: string
          tags?: string[]
          team_code?: string
          text?: string
        }
        Update: {
          athlete_id?: string
          athlete_name?: string
          away_score?: number | null
          clock?: string
          competition?: string
          created_at?: string
          game_date?: string
          game_id?: string
          home_score?: number | null
          id?: string
          is_postseason?: boolean
          opponent_code?: string
          period_label?: string
          play_score?: number
          season?: number | null
          sequence?: number
          sport?: string
          stakes_label?: string
          tags?: string[]
          team_code?: string
          text?: string
        }
        Relationships: []
      }
      season_finale_views: {
        Row: {
          awards_seen_at: string | null
          league_id: string
          season: number
          user_id: string
          wrapped_seen_at: string | null
        }
        ComputedFields: never
        Insert: {
          awards_seen_at?: string | null
          league_id: string
          season: number
          user_id: string
          wrapped_seen_at?: string | null
        }
        Update: {
          awards_seen_at?: string | null
          league_id?: string
          season?: number
          user_id?: string
          wrapped_seen_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "season_finale_views_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      set_card_history: {
        Row: {
          at: string
          card_id: string
          from_user: string | null
          id: number
          kind: string
          print_id: string
          to_user: string | null
          trade_id: string | null
        }
        ComputedFields: never
        Insert: {
          at?: string
          card_id: string
          from_user?: string | null
          id?: number
          kind: string
          print_id: string
          to_user?: string | null
          trade_id?: string | null
        }
        Update: {
          at?: string
          card_id?: string
          from_user?: string | null
          id?: number
          kind?: string
          print_id?: string
          to_user?: string | null
          trade_id?: string | null
        }
        Relationships: []
      }
      set_prints: {
        Row: {
          athlete_id: string
          athlete_name: string
          bb_score: number
          big_label: string
          big_value: string
          card_type: string
          created_at: string
          external_game_id: string
          final_score: string
          finish: string
          game_date: string
          headline: string
          id: string
          jersey: string
          moment_id: string | null
          opponent_code: string
          partner_bb_score: number
          partner_id: string | null
          partner_jersey: string
          partner_name: string
          partner_stat_line: NonNullable<Json>
          playoff: boolean
          position: string
          primetime: boolean
          print_run: number | null
          pulled: number
          set_id: string
          sport: string
          stat_line: NonNullable<Json>
          team_code: string
          team_color: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          athlete_name?: string
          bb_score?: number
          big_label?: string
          big_value?: string
          card_type?: string
          created_at?: string
          external_game_id: string
          final_score?: string
          finish: string
          game_date: string
          headline?: string
          id?: string
          jersey?: string
          moment_id?: string | null
          opponent_code?: string
          partner_bb_score?: number
          partner_id?: string | null
          partner_jersey?: string
          partner_name?: string
          partner_stat_line?: NonNullable<Json>
          playoff?: boolean
          position?: string
          primetime?: boolean
          print_run?: number | null
          pulled?: number
          set_id: string
          sport: string
          stat_line?: NonNullable<Json>
          team_code?: string
          team_color?: string
        }
        Update: {
          athlete_id?: string
          athlete_name?: string
          bb_score?: number
          big_label?: string
          big_value?: string
          card_type?: string
          created_at?: string
          external_game_id?: string
          final_score?: string
          finish?: string
          game_date?: string
          headline?: string
          id?: string
          jersey?: string
          moment_id?: string | null
          opponent_code?: string
          partner_bb_score?: number
          partner_id?: string | null
          partner_jersey?: string
          partner_name?: string
          partner_stat_line?: NonNullable<Json>
          playoff?: boolean
          position?: string
          primetime?: boolean
          print_run?: number | null
          pulled?: number
          set_id?: string
          sport?: string
          stat_line?: NonNullable<Json>
          team_code?: string
          team_color?: string
        }
        Relationships: [
          {
            foreignKeyName: "set_prints_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "card_moments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "set_prints_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "card_sets"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_items: {
        Row: {
          active: boolean
          blurb: string
          cost: number
          duration: string
          id: string
          is_new: boolean
          kind: string
          limit_count: number
          limit_scope: string
          name: string
          payload: NonNullable<Json>
          rarity: string
          season_key: string
          sort: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          blurb?: string
          cost?: number
          duration?: string
          id: string
          is_new?: boolean
          kind: string
          limit_count?: number
          limit_scope?: string
          name: string
          payload?: NonNullable<Json>
          rarity?: string
          season_key?: string
          sort?: number
        }
        Update: {
          active?: boolean
          blurb?: string
          cost?: number
          duration?: string
          id?: string
          is_new?: boolean
          kind?: string
          limit_count?: number
          limit_scope?: string
          name?: string
          payload?: NonNullable<Json>
          rarity?: string
          season_key?: string
          sort?: number
        }
        Relationships: []
      }
      signature_games: {
        Row: {
          athlete_id: string
          athlete_name: string
          competition: string
          created_at: string
          game_date: string
          game_id: string
          id: string
          is_postseason: boolean
          moment_score: number
          opponent_code: string
          season: number | null
          sport: string
          stakes_label: string
          stat_line: string
          summary: string
          tags: string[]
          team_code: string
          title: string
        }
        ComputedFields: never
        Insert: {
          athlete_id: string
          athlete_name?: string
          competition?: string
          created_at?: string
          game_date: string
          game_id: string
          id?: string
          is_postseason?: boolean
          moment_score: number
          opponent_code?: string
          season?: number | null
          sport: string
          stakes_label?: string
          stat_line?: string
          summary?: string
          tags?: string[]
          team_code?: string
          title: string
        }
        Update: {
          athlete_id?: string
          athlete_name?: string
          competition?: string
          created_at?: string
          game_date?: string
          game_id?: string
          id?: string
          is_postseason?: boolean
          moment_score?: number
          opponent_code?: string
          season?: number | null
          sport?: string
          stakes_label?: string
          stat_line?: string
          summary?: string
          tags?: string[]
          team_code?: string
          title?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      social_events: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          kind: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id?: string
          kind: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          kind?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      sport_games: {
        Row: {
          away_code: string
          away_color: string
          away_form: string
          away_logo: string
          away_name: string
          away_rank: number | null
          away_record: string
          away_score: number
          broadcast: string
          clock: string
          competition: string
          events: NonNullable<Json>
          external_id: string
          feed_id: string | null
          game_date: string
          home_code: string
          home_color: string
          home_form: string
          home_logo: string
          home_name: string
          home_rank: number | null
          home_record: string
          home_score: number
          id: string
          is_red_zone: boolean
          leaders: NonNullable<Json>
          over_under: string
          period: number
          period_label: string
          possession: string
          season_type: string
          situation: string
          sport: string
          spread: string
          start_time: string | null
          status: string
          status_detail: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          away_code?: string
          away_color?: string
          away_form?: string
          away_logo?: string
          away_name?: string
          away_rank?: number | null
          away_record?: string
          away_score?: number
          broadcast?: string
          clock?: string
          competition?: string
          events?: NonNullable<Json>
          external_id: string
          feed_id?: string | null
          game_date: string
          home_code?: string
          home_color?: string
          home_form?: string
          home_logo?: string
          home_name?: string
          home_rank?: number | null
          home_record?: string
          home_score?: number
          id?: string
          is_red_zone?: boolean
          leaders?: NonNullable<Json>
          over_under?: string
          period?: number
          period_label?: string
          possession?: string
          season_type?: string
          situation?: string
          sport: string
          spread?: string
          start_time?: string | null
          status?: string
          status_detail?: string
          updated_at?: string
        }
        Update: {
          away_code?: string
          away_color?: string
          away_form?: string
          away_logo?: string
          away_name?: string
          away_rank?: number | null
          away_record?: string
          away_score?: number
          broadcast?: string
          clock?: string
          competition?: string
          events?: NonNullable<Json>
          external_id?: string
          feed_id?: string | null
          game_date?: string
          home_code?: string
          home_color?: string
          home_form?: string
          home_logo?: string
          home_name?: string
          home_rank?: number | null
          home_record?: string
          home_score?: number
          id?: string
          is_red_zone?: boolean
          leaders?: NonNullable<Json>
          over_under?: string
          period?: number
          period_label?: string
          possession?: string
          season_type?: string
          situation?: string
          sport?: string
          spread?: string
          start_time?: string | null
          status?: string
          status_detail?: string
          updated_at?: string
        }
        Relationships: []
      }
      sport_moments: {
        Row: {
          athlete_id: string | null
          athlete_name: string | null
          away_score: number | null
          clock: string
          competition: string
          contributing_games: NonNullable<Json>
          dedupe_key: string
          detail: string
          detected_at: string
          evidence: NonNullable<Json>
          external_game_id: string
          game_date: string
          home_score: number | null
          id: string
          importance: number
          opponent_code: string | null
          period: number | null
          period_label: string
          rule_id: string
          season: number | null
          sport: string
          stat_label: string
          stat_value: number | null
          status: string
          summary: string
          team_code: string | null
          title: string
          trigger_sequence: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          athlete_id?: string | null
          athlete_name?: string | null
          away_score?: number | null
          clock?: string
          competition?: string
          contributing_games?: NonNullable<Json>
          dedupe_key: string
          detail?: string
          detected_at?: string
          evidence?: NonNullable<Json>
          external_game_id: string
          game_date: string
          home_score?: number | null
          id?: string
          importance?: number
          opponent_code?: string | null
          period?: number | null
          period_label?: string
          rule_id: string
          season?: number | null
          sport: string
          stat_label?: string
          stat_value?: number | null
          status?: string
          summary: string
          team_code?: string | null
          title: string
          trigger_sequence?: number | null
          updated_at?: string
        }
        Update: {
          athlete_id?: string | null
          athlete_name?: string | null
          away_score?: number | null
          clock?: string
          competition?: string
          contributing_games?: NonNullable<Json>
          dedupe_key?: string
          detail?: string
          detected_at?: string
          evidence?: NonNullable<Json>
          external_game_id?: string
          game_date?: string
          home_score?: number | null
          id?: string
          importance?: number
          opponent_code?: string | null
          period?: number | null
          period_label?: string
          rule_id?: string
          season?: number | null
          sport?: string
          stat_label?: string
          stat_value?: number | null
          status?: string
          summary?: string
          team_code?: string | null
          title?: string
          trigger_sequence?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sport_moments_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "sports_achievement_definitions"
            referencedColumns: ["id"]
          },
        ]
      }
      sport_month_sync: {
        Row: {
          competition: string
          games: number
          month: string
          sport: string
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          competition?: string
          games?: number
          month: string
          sport: string
          synced_at?: string
        }
        Update: {
          competition?: string
          games?: number
          month?: string
          sport?: string
          synced_at?: string
        }
        Relationships: []
      }
      sport_standings: {
        Row: {
          away_record: string
          competition: string
          conference_record: string
          differential: string
          games_back: string
          group_name: string
          home_record: string
          id: string
          losses: number
          ot_losses: number
          parent_group: string
          points_against: number
          points_for: number
          position: number
          rank: number | null
          season: number
          sport: string
          streak: string
          team_code: string
          team_logo: string
          team_name: string
          ties: number
          updated_at: string
          win_pct: number
          wins: number
        }
        ComputedFields: never
        Insert: {
          away_record?: string
          competition?: string
          conference_record?: string
          differential?: string
          games_back?: string
          group_name?: string
          home_record?: string
          id?: string
          losses?: number
          ot_losses?: number
          parent_group?: string
          points_against?: number
          points_for?: number
          position?: number
          rank?: number | null
          season: number
          sport: string
          streak?: string
          team_code: string
          team_logo?: string
          team_name?: string
          ties?: number
          updated_at?: string
          win_pct?: number
          wins?: number
        }
        Update: {
          away_record?: string
          competition?: string
          conference_record?: string
          differential?: string
          games_back?: string
          group_name?: string
          home_record?: string
          id?: string
          losses?: number
          ot_losses?: number
          parent_group?: string
          points_against?: number
          points_for?: number
          position?: number
          rank?: number | null
          season?: number
          sport?: string
          streak?: string
          team_code?: string
          team_logo?: string
          team_name?: string
          ties?: number
          updated_at?: string
          win_pct?: number
          wins?: number
        }
        Relationships: []
      }
      sports_achievement_definitions: {
        Row: {
          category: string
          config: NonNullable<Json>
          enabled: boolean
          id: string
          importance: number
          name: string
          sport: string
          trigger_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          config?: NonNullable<Json>
          enabled?: boolean
          id: string
          importance?: number
          name: string
          sport: string
          trigger_type: string
          updated_at?: string
        }
        Update: {
          category?: string
          config?: NonNullable<Json>
          enabled?: boolean
          id?: string
          importance?: number
          name?: string
          sport?: string
          trigger_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      sports_follows: {
        Row: {
          alerts: NonNullable<Json>
          competition: string
          created_at: string
          display_name: string
          id: string
          kind: string
          logo: string
          ref_id: string
          sport: string
          team_code: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          alerts?: NonNullable<Json>
          competition?: string
          created_at?: string
          display_name?: string
          id?: string
          kind: string
          logo?: string
          ref_id: string
          sport: string
          team_code?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          alerts?: NonNullable<Json>
          competition?: string
          created_at?: string
          display_name?: string
          id?: string
          kind?: string
          logo?: string
          ref_id?: string
          sport?: string
          team_code?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      startup_pick_owners: {
        Row: {
          current_team_id: string
          league_id: string
          original_team_id: string
          round: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          current_team_id: string
          league_id: string
          original_team_id: string
          round: number
          updated_at?: string
        }
        Update: {
          current_team_id?: string
          league_id?: string
          original_team_id?: string
          round?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "startup_pick_owners_current_team_id_fkey"
            columns: ["current_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "startup_pick_owners_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "startup_pick_owners_original_team_id_fkey"
            columns: ["original_team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      stream_submissions: {
        Row: {
          answered_at: string | null
          created_at: string
          creator_note: string
          id: string
          is_app_user: boolean
          mode: string
          note: string
          preset: string
          side_a: NonNullable<Json>
          side_b: NonNullable<Json>
          slots: NonNullable<Json>
          status: string
          ticket: number
          verdict: string | null
          viewer_handle: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          created_at?: string
          creator_note?: string
          id?: string
          is_app_user?: boolean
          mode: string
          note?: string
          preset: string
          side_a: NonNullable<Json>
          side_b?: NonNullable<Json>
          slots?: NonNullable<Json>
          status?: string
          ticket?: never
          verdict?: string | null
          viewer_handle: string
        }
        Update: {
          answered_at?: string | null
          created_at?: string
          creator_note?: string
          id?: string
          is_app_user?: boolean
          mode?: string
          note?: string
          preset?: string
          side_a?: NonNullable<Json>
          side_b?: NonNullable<Json>
          slots?: NonNullable<Json>
          status?: string
          ticket?: never
          verdict?: string | null
          viewer_handle?: string
        }
        Relationships: []
      }
      superlative_wins: {
        Row: {
          award_key: string
          created_at: string
          detail: string | null
          display: string
          id: string
          league_id: string
          points: number
          scope: string
          season: number
          team_id: string
          title: string
          user_id: string | null
          week: number
        }
        ComputedFields: never
        Insert: {
          award_key: string
          created_at?: string
          detail?: string | null
          display?: string
          id?: string
          league_id: string
          points?: number
          scope: string
          season: number
          team_id: string
          title: string
          user_id?: string | null
          week?: number
        }
        Update: {
          award_key?: string
          created_at?: string
          detail?: string | null
          display?: string
          id?: string
          league_id?: string
          points?: number
          scope?: string
          season?: number
          team_id?: string
          title?: string
          user_id?: string | null
          week?: number
        }
        Relationships: []
      }
      support_requests: {
        Row: {
          contact: string
          created_at: string
          id: string
          kind: string
          message: string
          resolved_at: string | null
          status: string
          username: string
        }
        ComputedFields: never
        Insert: {
          contact?: string
          created_at?: string
          id?: string
          kind?: string
          message?: string
          resolved_at?: string | null
          status?: string
          username: string
        }
        Update: {
          contact?: string
          created_at?: string
          id?: string
          kind?: string
          message?: string
          resolved_at?: string | null
          status?: string
          username?: string
        }
        Relationships: []
      }
      taxi_spots: {
        Row: {
          added_at: string
          id: string
          league_id: string
          player_id: string
          rookie_season: number | null
          team_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          id?: string
          league_id: string
          player_id: string
          rookie_season?: number | null
          team_id: string
        }
        Update: {
          added_at?: string
          id?: string
          league_id?: string
          player_id?: string
          rookie_season?: number | null
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "taxi_spots_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "taxi_spots_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        ComputedFields: never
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
      team_managers: {
        Row: {
          added_by: string | null
          created_at: string
          league_id: string
          team_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          league_id: string
          team_id: string
          user_id: string
        }
        Update: {
          added_by?: string | null
          created_at?: string
          league_id?: string
          team_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_managers_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_managers_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      team_strength_snapshots: {
        Row: {
          components: NonNullable<Json>
          created_at: string
          league_id: string
          rank: number
          score: number
          season: number
          team_id: string
          week: number
        }
        ComputedFields: never
        Insert: {
          components?: NonNullable<Json>
          created_at?: string
          league_id: string
          rank: number
          score: number
          season: number
          team_id: string
          week: number
        }
        Update: {
          components?: NonNullable<Json>
          created_at?: string
          league_id?: string
          rank?: number
          score?: number
          season?: number
          team_id?: string
          week?: number
        }
        Relationships: []
      }
      team_week_scores: {
        Row: {
          actual: number
          finalized_at: string | null
          finalized_by: string | null
          id: string
          is_final: boolean
          league_id: string
          projected: number
          team_id: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          actual?: number
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          is_final?: boolean
          league_id: string
          projected?: number
          team_id: string
          updated_at?: string
          week: number
        }
        Update: {
          actual?: number
          finalized_at?: string | null
          finalized_by?: string | null
          id?: string
          is_final?: boolean
          league_id?: string
          projected?: number
          team_id?: string
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_week_scores_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_week_scores_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          abbrev: string
          created_at: string
          dues_status: string
          espn_team_id: number | null
          id: string
          league_id: string | null
          name: string
          owner_name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          abbrev: string
          created_at?: string
          dues_status?: string
          espn_team_id?: number | null
          id?: string
          league_id?: string | null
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
          league_id?: string | null
          name?: string
          owner_name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "teams_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      teams_v2: {
        Row: {
          abbr: string
          created_at: string
          draft_slot: number | null
          faab_balance: number
          id: string
          league_id: string
          logo_url: string | null
          name: string
          owner_user_id: string | null
          slogan: string | null
          waiver_priority: number
        }
        ComputedFields: never
        Insert: {
          abbr?: string
          created_at?: string
          draft_slot?: number | null
          faab_balance?: number
          id?: string
          league_id: string
          logo_url?: string | null
          name: string
          owner_user_id?: string | null
          slogan?: string | null
          waiver_priority?: number
        }
        Update: {
          abbr?: string
          created_at?: string
          draft_slot?: number | null
          faab_balance?: number
          id?: string
          league_id?: string
          logo_url?: string | null
          name?: string
          owner_user_id?: string | null
          slogan?: string | null
          waiver_priority?: number
        }
        Relationships: [
          {
            foreignKeyName: "teams_v2_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_block_entries: {
        Row: {
          asking: string[]
          id: string
          league_id: string
          listed_at: string
          note: string
          player_id: string
          status: string
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asking?: string[]
          id?: string
          league_id: string
          listed_at?: string
          note?: string
          player_id: string
          status?: string
          team_id: string
          updated_at?: string
        }
        Update: {
          asking?: string[]
          id?: string
          league_id?: string
          listed_at?: string
          note?: string
          player_id?: string
          status?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_block_entries_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_block_entries_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_block_picks: {
        Row: {
          id: string
          league_id: string
          note: string
          pick_id: string
          status: string
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          league_id: string
          note?: string
          pick_id: string
          status?: string
          team_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          league_id?: string
          note?: string
          pick_id?: string
          status?: string
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_block_picks_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_block_picks_pick_id_fkey"
            columns: ["pick_id"]
            isOneToOne: false
            referencedRelation: "dynasty_pick_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_block_picks_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
      trade_news: {
        Row: {
          created_at: string
          favors: string | null
          headline: string
          id: string
          league_id: string
          payload: NonNullable<Json>
          summary: string
          trade_id: string | null
          verdict: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          favors?: string | null
          headline: string
          id?: string
          league_id: string
          payload?: NonNullable<Json>
          summary: string
          trade_id?: string | null
          verdict: string
        }
        Update: {
          created_at?: string
          favors?: string | null
          headline?: string
          id?: string
          league_id?: string
          payload?: NonNullable<Json>
          summary?: string
          trade_id?: string | null
          verdict?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_news_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_retros: {
        Row: {
          league_id: string
          narrative: string
          trade_id: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          league_id: string
          narrative?: string
          trade_id: string
          updated_at?: string
          week: number
        }
        Update: {
          league_id?: string
          narrative?: string
          trade_id?: string
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "trade_retros_trade_id_fkey"
            columns: ["trade_id"]
            isOneToOne: true
            referencedRelation: "league_trades"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_targets: {
        Row: {
          created_at: string
          id: string
          league_id: string
          note: string
          player_id: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id: string
          note?: string
          player_id: string
          team_id: string
        }
        Update: {
          created_at?: string
          id?: string
          league_id?: string
          note?: string
          player_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_targets_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_targets_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      trade_wants: {
        Row: {
          id: string
          league_id: string
          note: string
          positions: string[]
          rounds: number[]
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          league_id: string
          note?: string
          positions?: string[]
          rounds?: number[]
          team_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          league_id?: string
          note?: string
          positions?: string[]
          rounds?: number[]
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trade_wants_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trade_wants_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      trades: {
        Row: {
          created_at: string
          id: string
          league_id: string | null
          note: string
          proposed_by: string
          resolved_at: string | null
          status: string
          team_a_id: string
          team_b_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          league_id?: string | null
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
          league_id?: string | null
          note?: string
          proposed_by?: string
          resolved_at?: string | null
          status?: string
          team_a_id?: string
          team_b_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trades_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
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
      trivia_entries: {
        Row: {
          answers: NonNullable<Json>
          day: string
          joined_at: string
          paid: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          day: string
          joined_at?: string
          paid?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          day?: string
          joined_at?: string
          paid?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trivia_entries_day_fkey"
            columns: ["day"]
            isOneToOne: false
            referencedRelation: "trivia_shows"
            referencedColumns: ["day"]
          },
        ]
      }
      trivia_shows: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          day: string
          questions: NonNullable<Json>
          result: Json | null
          settled_at: string | null
          spares: NonNullable<Json>
          starts_at: string
          status: string
          updated_at: string
          voided: number[]
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          day: string
          questions?: NonNullable<Json>
          result?: Json | null
          settled_at?: string | null
          spares?: NonNullable<Json>
          starts_at: string
          status?: string
          updated_at?: string
          voided?: number[]
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          day?: string
          questions?: NonNullable<Json>
          result?: Json | null
          settled_at?: string | null
          spares?: NonNullable<Json>
          starts_at?: string
          status?: string
          updated_at?: string
          voided?: number[]
        }
        Relationships: []
      }
      ufc_rankings_snapshot: {
        Row: {
          data: NonNullable<Json>
          fetched_at: string
          id: number
          source: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          fetched_at?: string
          id?: number
          source?: string
        }
        Update: {
          data?: NonNullable<Json>
          fetched_at?: string
          id?: number
          source?: string
        }
        Relationships: []
      }
      user_activity_events: {
        Row: {
          created_at: string
          id: number
          kind: string
          league_id: string | null
          meta: NonNullable<Json>
          name: string
          route: string | null
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          kind?: string
          league_id?: string | null
          meta?: NonNullable<Json>
          name: string
          route?: string | null
          session_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: number
          kind?: string
          league_id?: string | null
          meta?: NonNullable<Json>
          name?: string
          route?: string | null
          session_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_badge_showcase: {
        Row: {
          badge_slug: string
          slot: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_slug: string
          slot: number
          user_id: string
        }
        Update: {
          badge_slug?: string
          slot?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badge_showcase_badge_slug_fkey"
            columns: ["badge_slug"]
            isOneToOne: false
            referencedRelation: "badge_catalog"
            referencedColumns: ["slug"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_slug: string
          detail: string
          earned_at: string
          id: string
          league_id: string | null
          season: number | null
          seen: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_slug: string
          detail?: string
          earned_at?: string
          id?: string
          league_id?: string | null
          season?: number | null
          seen?: boolean
          user_id: string
        }
        Update: {
          badge_slug?: string
          detail?: string
          earned_at?: string
          id?: string
          league_id?: string | null
          season?: number | null
          seen?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_slug_fkey"
            columns: ["badge_slug"]
            isOneToOne: false
            referencedRelation: "badge_catalog"
            referencedColumns: ["slug"]
          },
        ]
      }
      user_cards: {
        Row: {
          acquired_at: string
          athlete_id: string
          best_game_date: string | null
          best_game_id: string
          best_score: number
          display_season: string
          free: boolean
          games: number
          id: string
          mint: number
          points_earned: number
          sport: string
          user_id: string
          xp: number
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          athlete_id: string
          best_game_date?: string | null
          best_game_id?: string
          best_score?: number
          display_season?: string
          free?: boolean
          games?: number
          id?: string
          mint: number
          points_earned?: number
          sport: string
          user_id: string
          xp?: number
        }
        Update: {
          acquired_at?: string
          athlete_id?: string
          best_game_date?: string | null
          best_game_id?: string
          best_score?: number
          display_season?: string
          free?: boolean
          games?: number
          id?: string
          mint?: number
          points_earned?: number
          sport?: string
          user_id?: string
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "user_cards_sport_athlete_id_fkey"
            columns: ["sport", "athlete_id"]
            isOneToOne: false
            referencedRelation: "card_players"
            referencedColumns: ["sport", "athlete_id"]
          },
        ]
      }
      user_follows: {
        Row: {
          created_at: string
          followed_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followed_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followed_id?: string
          follower_id?: string
        }
        Relationships: []
      }
      user_inventory: {
        Row: {
          acquired_at: string
          equipped: boolean
          expires_at: string | null
          id: string
          item_id: string
          qty: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          equipped?: boolean
          expires_at?: string | null
          id?: string
          item_id: string
          qty?: number
          user_id: string
        }
        Update: {
          acquired_at?: string
          equipped?: boolean
          expires_at?: string | null
          id?: string
          item_id?: string
          qty?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_inventory_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "shop_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_moments: {
        Row: {
          claimed_at: string
          copy_no: number
          moment_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          copy_no: number
          moment_id: string
          user_id: string
        }
        Update: {
          claimed_at?: string
          copy_no?: number
          moment_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_moments_moment_id_fkey"
            columns: ["moment_id"]
            isOneToOne: false
            referencedRelation: "card_moments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_multipliers: {
        Row: {
          applied_at: string | null
          bonus_xp: number
          card_id: string | null
          created_at: string
          finish: string
          id: string
          pack_id: string | null
          sport: string
          stat: string
          status: string
          strength: number
          used_game_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          bonus_xp?: number
          card_id?: string | null
          created_at?: string
          finish: string
          id?: string
          pack_id?: string | null
          sport: string
          stat: string
          status?: string
          strength: number
          used_game_id?: string
          user_id: string
        }
        Update: {
          applied_at?: string | null
          bonus_xp?: number
          card_id?: string | null
          created_at?: string
          finish?: string
          id?: string
          pack_id?: string | null
          sport?: string
          stat?: string
          status?: string
          strength?: number
          used_game_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_multipliers_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_multipliers_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "pack_opens"
            referencedColumns: ["id"]
          },
        ]
      }
      user_notifications: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          path: string | null
          pushed: boolean
          read_at: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          category: string
          created_at?: string
          id?: string
          path?: string | null
          pushed?: boolean
          read_at?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          path?: string | null
          pushed?: boolean
          read_at?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          last_active_league_id: string | null
          last_active_nba_league_id: string | null
          last_active_nfl_league_id: string | null
          theme: string | null
          updated_at: string
          user_id: string
          walkthrough_v1_seen: boolean
        }
        ComputedFields: never
        Insert: {
          last_active_league_id?: string | null
          last_active_nba_league_id?: string | null
          last_active_nfl_league_id?: string | null
          theme?: string | null
          updated_at?: string
          user_id: string
          walkthrough_v1_seen?: boolean
        }
        Update: {
          last_active_league_id?: string | null
          last_active_nba_league_id?: string | null
          last_active_nfl_league_id?: string | null
          theme?: string | null
          updated_at?: string
          user_id?: string
          walkthrough_v1_seen?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "user_preferences_last_active_league_id_fkey"
            columns: ["last_active_league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_preferences_last_active_nba_league_id_fkey"
            columns: ["last_active_nba_league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_preferences_last_active_nfl_league_id_fkey"
            columns: ["last_active_nfl_league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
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
      user_sessions: {
        Row: {
          events: number
          id: string
          last_seen_at: string
          platform: string
          started_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          events?: number
          id: string
          last_seen_at?: string
          platform?: string
          started_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          events?: number
          id?: string
          last_seen_at?: string
          platform?: string
          started_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_set_cards: {
        Row: {
          acquired_at: string
          id: string
          locked_at: string | null
          locked_card_id: string | null
          on_block: boolean
          origin_user_id: string | null
          print_id: string
          serial: number | null
          source: string
          trades: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acquired_at?: string
          id?: string
          locked_at?: string | null
          locked_card_id?: string | null
          on_block?: boolean
          origin_user_id?: string | null
          print_id: string
          serial?: number | null
          source?: string
          trades?: number
          user_id: string
        }
        Update: {
          acquired_at?: string
          id?: string
          locked_at?: string | null
          locked_card_id?: string | null
          on_block?: boolean
          origin_user_id?: string | null
          print_id?: string
          serial?: number | null
          source?: string
          trades?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_set_cards_locked_card_id_fkey"
            columns: ["locked_card_id"]
            isOneToOne: false
            referencedRelation: "user_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_set_cards_print_id_fkey"
            columns: ["print_id"]
            isOneToOne: false
            referencedRelation: "set_prints"
            referencedColumns: ["id"]
          },
        ]
      }
      user_showcase: {
        Row: {
          equipped_banner: string | null
          equipped_bubble: string | null
          equipped_frame: string | null
          equipped_ticket: string | null
          equipped_title: string | null
          hide_bank: boolean
          title_expires_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          equipped_banner?: string | null
          equipped_bubble?: string | null
          equipped_frame?: string | null
          equipped_ticket?: string | null
          equipped_title?: string | null
          hide_bank?: boolean
          title_expires_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          equipped_banner?: string | null
          equipped_bubble?: string | null
          equipped_frame?: string | null
          equipped_ticket?: string | null
          equipped_title?: string | null
          hide_bank?: boolean
          title_expires_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_sport_prefs: {
        Row: {
          favorite_teams: NonNullable<Json>
          sport_order: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          favorite_teams?: NonNullable<Json>
          sport_order?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          favorite_teams?: NonNullable<Json>
          sport_order?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_taunts: {
        Row: {
          context: string
          created_at: string
          id: string
          item_id: string
          league_id: string
          sender_id: string
          target_user_id: string | null
          week: number | null
        }
        ComputedFields: never
        Insert: {
          context?: string
          created_at?: string
          id?: string
          item_id: string
          league_id: string
          sender_id: string
          target_user_id?: string | null
          week?: number | null
        }
        Update: {
          context?: string
          created_at?: string
          id?: string
          item_id?: string
          league_id?: string
          sender_id?: string
          target_user_id?: string | null
          week?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "user_taunts_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
      waiver_claims: {
        Row: {
          asset_sport: string
          bid: number
          created_at: string
          created_by: string | null
          drop_player_id: string | null
          drop_player_key: string | null
          id: string
          league_id: string
          player_id: string
          player_key: string | null
          processed_at: string | null
          result_note: string
          status: string
          team_id: string
        }
        ComputedFields: never
        Insert: {
          asset_sport?: string
          bid?: number
          created_at?: string
          created_by?: string | null
          drop_player_id?: string | null
          drop_player_key?: string | null
          id?: string
          league_id: string
          player_id: string
          player_key?: string | null
          processed_at?: string | null
          result_note?: string
          status?: string
          team_id: string
        }
        Update: {
          asset_sport?: string
          bid?: number
          created_at?: string
          created_by?: string | null
          drop_player_id?: string | null
          drop_player_key?: string | null
          id?: string
          league_id?: string
          player_id?: string
          player_key?: string | null
          processed_at?: string | null
          result_note?: string
          status?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "waiver_claims_drop_player_id_fkey"
            columns: ["drop_player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiver_claims_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiver_claims_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "nfl_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "waiver_claims_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_asset_overrides: {
        Row: {
          asset_id: string
          league_id: string
          position: string | null
          school_id: string | null
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          league_id: string
          position?: string | null
          school_id?: string | null
          updated_at?: string
          updated_by: string
        }
        Update: {
          asset_id?: string
          league_id?: string
          position?: string | null
          school_id?: string | null
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_asset_overrides_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "weekly_fantasy_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_asset_overrides_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_asset_overrides_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "college_schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_asset_overrides_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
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
        ComputedFields: never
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
      weekly_fantasy_assets: {
        Row: {
          active: boolean
          class_year: string | null
          headshot_url: string | null
          id: string
          kind: string
          name: string
          position: string
          school_id: string
          source_id: string
          sport: string
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          class_year?: string | null
          headshot_url?: string | null
          id?: string
          kind: string
          name: string
          position: string
          school_id: string
          source_id: string
          sport: string
          status?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          class_year?: string | null
          headshot_url?: string | null
          id?: string
          kind?: string
          name?: string
          position?: string
          school_id?: string
          source_id?: string
          sport?: string
          status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_fantasy_assets_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "college_schools"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_fantasy_games: {
        Row: {
          away_school_id: string
          game_id: string
          home_school_id: string
          kickoff: string | null
          period_kind: string
          season: number
          sport: string
          state: string
          updated_at: string
          week: number
        }
        ComputedFields: never
        Insert: {
          away_school_id: string
          game_id: string
          home_school_id: string
          kickoff?: string | null
          period_kind?: string
          season: number
          sport: string
          state?: string
          updated_at?: string
          week: number
        }
        Update: {
          away_school_id?: string
          game_id?: string
          home_school_id?: string
          kickoff?: string | null
          period_kind?: string
          season?: number
          sport?: string
          state?: string
          updated_at?: string
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_fantasy_games_away_school_id_fkey"
            columns: ["away_school_id"]
            isOneToOne: false
            referencedRelation: "college_schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_fantasy_games_home_school_id_fkey"
            columns: ["home_school_id"]
            isOneToOne: false
            referencedRelation: "college_schools"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_fantasy_stats: {
        Row: {
          asset_id: string
          game_id: string
          source: string
          sport: string
          stats: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asset_id: string
          game_id: string
          source?: string
          sport?: string
          stats?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          asset_id?: string
          game_id?: string
          source?: string
          sport?: string
          stats?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "weekly_fantasy_stats_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "weekly_fantasy_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_fantasy_stats_sport_game_id_fkey"
            columns: ["sport", "game_id"]
            isOneToOne: false
            referencedRelation: "weekly_fantasy_games"
            referencedColumns: ["sport", "game_id"]
          },
        ]
      }
      weekly_player_rankings: {
        Row: {
          espn_pos_rank: number | null
          market_proj: number | null
          matchup_grade: number | null
          opponent: string
          our_proj: number | null
          overall_rank: number
          player_id: string
          pos_rank: number
          position: string
          published_at: string
          score: number
          season: number
          week: number
        }
        ComputedFields: never
        Insert: {
          espn_pos_rank?: number | null
          market_proj?: number | null
          matchup_grade?: number | null
          opponent?: string
          our_proj?: number | null
          overall_rank: number
          player_id: string
          pos_rank: number
          position: string
          published_at?: string
          score?: number
          season: number
          week: number
        }
        Update: {
          espn_pos_rank?: number | null
          market_proj?: number | null
          matchup_grade?: number | null
          opponent?: string
          our_proj?: number | null
          overall_rank?: number
          player_id?: string
          pos_rank?: number
          position?: string
          published_at?: string
          score?: number
          season?: number
          week?: number
        }
        Relationships: []
      }
      weekly_recaps: {
        Row: {
          awards: NonNullable<Json>
          body: string
          created_at: string
          headline: string
          id: string
          league_id: string | null
          matchup_away: string
          matchup_home: string
          matchup_note: string
          season: number
          week: number
        }
        ComputedFields: never
        Insert: {
          awards?: NonNullable<Json>
          body?: string
          created_at?: string
          headline?: string
          id?: string
          league_id?: string | null
          matchup_away?: string
          matchup_home?: string
          matchup_note?: string
          season: number
          week: number
        }
        Update: {
          awards?: NonNullable<Json>
          body?: string
          created_at?: string
          headline?: string
          id?: string
          league_id?: string | null
          matchup_away?: string
          matchup_home?: string
          matchup_note?: string
          season?: number
          week?: number
        }
        Relationships: [
          {
            foreignKeyName: "weekly_recaps_league_id_fkey"
            columns: ["league_id"]
            isOneToOne: false
            referencedRelation: "leagues"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      acquire_job_lock: {
        Args: { p_job: string; p_ttl_ms: number }
        Returns: boolean
      }
      apply_ppr_ranks: { Args: { _rows: Json }; Returns: number }
      are_friends: { Args: { _a: string; _b: string }; Returns: boolean }
      badge_bump: {
        Args: {
          _absolute?: boolean
          _slug: string
          _uid: string
          _value: number
        }
        Returns: number
      }
      baller_add_spend: {
        Args: { _micros: number; _mode: string; _month: string }
        Returns: number
      }
      baller_refund: {
        Args: { _day: string; _mode: string; _uid: string }
        Returns: undefined
      }
      baller_take: {
        Args: { _day: string; _limit: number; _mode: string; _uid: string }
        Returns: number
      }
      bb_leader_averages: {
        Args: {
          _from: string
          _limit: number
          _min: number
          _offset?: number
          _sport: string
        }
        Returns: {
          athlete_id: string
          athlete_name: string
          avg_score: number
          best_score: number
          games: number
          pos: string
          team_code: string
        }[]
      }
      bb_regrade_xp: { Args: { _rows: Json }; Returns: number }
      bb_week_key: { Args: Record<PropertyKey, never>; Returns: string }
      can_access_creator_studio: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_message: { Args: { _me: string; _other: string }; Returns: boolean }
      card_buy: {
        Args: {
          _athlete: string
          _jersey: string
          _name: string
          _position: string
          _price: number
          _season: string
          _sport: string
          _team: string
          _uid: string
        }
        Returns: Json
      }
      card_finish_key: { Args: { _f: string }; Returns: string }
      card_log_xp: { Args: { _rows: Json }; Returns: Json }
      card_moment_lock: { Args: { _card: string; _uid: string }; Returns: Json }
      card_pay_award: {
        Args: {
          _amount: number
          _cap: number
          _card: string
          _game: string
          _uid: string
        }
        Returns: number
      }
      card_recycle: {
        Args: { _cards: string[]; _dupe: Json; _uid: string }
        Returns: Json
      }
      card_trade_accept: {
        Args: { _trade: string; _uid: string }
        Returns: Json
      }
      card_trade_release: {
        Args: { _cards: string[]; _keep: string }
        Returns: undefined
      }
      card_trade_reverse: {
        Args: { _admin: string; _trade: string }
        Returns: Json
      }
      claim_live_refresh: {
        Args: { p_interval_ms: number; p_key: string }
        Returns: boolean
      }
      creator_team_directory: {
        Args: { search_text?: string }
        Returns: {
          display_name: string
          studio_role: string
          user_id: string
          username: string
        }[]
      }
      default_team_name: { Args: { _user: string }; Returns: string }
      delete_old_activity: { Args: Record<PropertyKey, never>; Returns: number }
      delete_user_data: { Args: { _user_id: string }; Returns: Json }
      expire_titles: { Args: Record<PropertyKey, never>; Returns: number }
      finish_job_lock: {
        Args: { p_duration_ms: number; p_job: string; p_result: string }
        Returns: undefined
      }
      games_grid_bump: {
        Args: {
          _cell: number
          _day: string
          _player: number
          _sport: string
          _v: number
        }
        Returns: undefined
      }
      grant_badge: {
        Args: {
          _detail?: string
          _league?: string
          _season?: number
          _slug: string
          _uid: string
        }
        Returns: boolean
      }
      has_blocked_name: { Args: { _text: string }; Returns: boolean }
      has_blocked_term: { Args: { _text: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_dm_participant: {
        Args: { _thread_id: string; _user_id: string }
        Returns: boolean
      }
      is_hidden_observer: {
        Args: { _league_id: string; _user_id: string }
        Returns: boolean
      }
      is_league_commish: {
        Args: { _league_id: string; _user_id: string }
        Returns: boolean
      }
      is_league_member: {
        Args: { _league_id: string; _user_id: string }
        Returns: boolean
      }
      lab_bump_trending: {
        Args: { _key: string; _kind: string; _label: string }
        Returns: undefined
      }
      league_role: {
        Args: { _league_id: string; _user_id: string }
        Returns: string
      }
      mini_enter: {
        Args: { _fee: number; _game: string; _uid: string }
        Returns: number
      }
      mini_settle: {
        Args: {
          _correct: number
          _run: string
          _survived?: number
          _void?: boolean
          _your_guy?: boolean
        }
        Returns: number
      }
      moment_claim: {
        Args: { _min_account_days?: number; _moment: string; _uid: string }
        Returns: Json
      }
      multiplier_apply: {
        Args: { _card: string; _mult: string; _slots: number; _uid: string }
        Returns: Json
      }
      multiplier_remove: {
        Args: { _mult: string; _uid: string }
        Returns: Json
      }
      pack_box_buy: {
        Args: {
          _day: string
          _hit: string
          _hit_index: number
          _kind: string
          _per_day: number
          _price: number
          _set: string
          _size: number
          _uid: string
        }
        Returns: Json
      }
      pack_commit: {
        Args: {
          _cards: Json
          _day: string
          _dupe: Json
          _free: boolean
          _max_bought: number
          _max_free: number
          _mult: Json
          _price: number
          _runs: Json
          _set: string
          _sport: string
          _uid: string
        }
        Returns: Json
      }
      pack_commit_gift: {
        Args: {
          _cards: Json
          _day: string
          _dupe: Json
          _gift: string
          _mult: Json
          _runs: Json
          _set: string
          _sport: string
          _target: string
          _type: string
          _uid: string
        }
        Returns: Json
      }
      pack_commit2: {
        Args: {
          _cards: Json
          _day: string
          _dupe: Json
          _free: boolean
          _max_bought: number
          _max_free: number
          _max_total: number
          _mult: Json
          _pity: boolean
          _price: number
          _runs: Json
          _scope_sport: boolean
          _set: string
          _sport: string
          _target: string
          _type: string
          _uid: string
        }
        Returns: Json
      }
      pack_craft: {
        Args: { _card: Json; _cost: number; _set: string; _uid: string }
        Returns: Json
      }
      pack_reward_grant: {
        Args: {
          _floor: string
          _kind: string
          _ref: string
          _source: string
          _uid: string
        }
        Returns: boolean
      }
      points_add_set_points: {
        Args: { _n: number; _uid: string }
        Returns: number
      }
      points_board: {
        Args: { _since: string }
        Returns: {
          earned: number
          user_id: string
          week: number
        }[]
      }
      points_bonus_packs: {
        Args: { _delta: number; _uid: string }
        Returns: number
      }
      points_counts: {
        Args: { _since: string; _uid: string; _week: string }
        Returns: Json
      }
      points_level_paid: { Args: { _n: number; _uid: string }; Returns: number }
      points_savers: { Args: { _delta: number; _uid: string }; Returns: number }
      points_vault: {
        Args: { _delta: number; _floor: string; _uid: string }
        Returns: number
      }
      predict_award: {
        Args: {
          _amount: number
          _capped?: boolean
          _overflow?: boolean
          _reason: string
          _ref_id?: string
          _ref_type?: string
          _uid: string
        }
        Returns: number
      }
      predict_checkin: { Args: { _uid: string }; Returns: Json }
      predict_grade_market: {
        Args: { _market: string; _result: string; _value?: number }
        Returns: number
      }
      predict_grade_mini: {
        Args: { _correct: number; _run: string }
        Returns: number
      }
      predict_place_pick: {
        Args: {
          _boost?: number
          _market: string
          _mode: string
          _side: string
          _stake?: number
          _uid: string
        }
        Returns: Json
      }
      predict_spend: {
        Args: {
          _amount: number
          _reason: string
          _ref_id?: string
          _ref_type?: string
          _uid: string
        }
        Returns: number
      }
      predict_today: { Args: Record<PropertyKey, never>; Returns: string }
      predict_wallet: {
        Args: { _uid: string }
        Returns: {
          age_ack: boolean
          balance: number
          best_free_streak: number
          best_play_streak: number
          checkin_streak: number
          created_at: string
          daily_date: string | null
          daily_earned: number
          daily_free_rewarded: number
          daily_overflow: number
          daily_play_count: number
          daily_risked: number
          daily_watch_pts: number
          free_milestones: NonNullable<Json>
          free_streak: number
          last_checkin_date: string | null
          lifetime_earned: number
          lifetime_spent: number
          onboarded: boolean
          play_streak: number
          user_id: string
          watch_seconds: number
        }
        SetofOptions: {
          from: "*"
          to: "predict_wallets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rate_limit_take: {
        Args: { _key: string; _max: number; _window_seconds: number }
        Returns: boolean
      }
      rebuild_league_write: {
        Args: {
          p_drop?: number
          p_id: string
          p_info: Json
          p_join?: Json
          p_rev: number
          p_save: string
          p_seats: Json
          p_unready: boolean
        }
        Returns: number
      }
      record_client_error: {
        Args: {
          p_day: string
          p_fingerprint: string
          p_message: string
          p_route: string
          p_stack: string
          p_user_agent: string
        }
        Returns: undefined
      }
      review_creator_ranking: {
        Args: {
          p_decision: string
          p_feedback: string
          p_id: string
          p_revision: number
          p_weight: number
        }
        Returns: undefined
      }
      save_creator_ranking: {
        Args: {
          p_entries: Json
          p_id: string
          p_kind: string
          p_preset: string
          p_revision: number
          p_season: number
          p_submit: boolean
          p_title: string
          p_week: number
        }
        Returns: string
      }
      set_creator_access: {
        Args: { grant_access: boolean; target_user: string }
        Returns: undefined
      }
      set_print_lock: {
        Args: { _c: Json; _finish: string; _run: number; _set: string }
        Returns: {
          athlete_id: string
          athlete_name: string
          bb_score: number
          big_label: string
          big_value: string
          card_type: string
          created_at: string
          external_game_id: string
          final_score: string
          finish: string
          game_date: string
          headline: string
          id: string
          jersey: string
          moment_id: string | null
          opponent_code: string
          partner_bb_score: number
          partner_id: string | null
          partner_jersey: string
          partner_name: string
          partner_stat_line: NonNullable<Json>
          playoff: boolean
          position: string
          primetime: boolean
          print_run: number | null
          pulled: number
          set_id: string
          sport: string
          stat_line: NonNullable<Json>
          team_code: string
          team_color: string
        }
        SetofOptions: {
          from: "*"
          to: "set_prints"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_rivalry_matchups: {
        Args: { _league_id: string; _pairs: Json; _week: number }
        Returns: number
      }
      shop_buy: {
        Args: { _item: string; _league?: string; _uid: string }
        Returns: Json
      }
      shop_equip: {
        Args: { _item: string; _on: boolean; _uid: string }
        Returns: boolean
      }
      snapshot_crowns: { Args: Record<PropertyKey, never>; Returns: number }
      social_blocked: { Args: { a: string; b: string }; Returns: boolean }
      social_last_seen: { Args: { member_id: string }; Returns: string }
      social_people: {
        Args: { league?: string; term?: string }
        Returns: {
          allow_messages_from: string
          avatar_path: string
          display_name: string
          reason: string
          user_id: string
          username: string
        }[]
      }
      social_profile_connections: {
        Args: { member_id: string }
        Returns: {
          followed_id: string
          follower_id: string
        }[]
      }
      social_profile_leagues: {
        Args: { member_id: string }
        Returns: {
          league_name: string
          member_role: string
        }[]
      }
      social_request: {
        Args: { introduction: string; other_id: string }
        Returns: string
      }
      social_respond: {
        Args: { accept: boolean; request_id: string }
        Returns: string
      }
      social_thread_visible: {
        Args: { tid: string; uid: string }
        Returns: boolean
      }
      stream_recent_calls: { Args: Record<PropertyKey, never>; Returns: Json }
      stream_ticket_status: { Args: { ticket_id: string }; Returns: Json }
      submit_stream_question: { Args: { payload: Json }; Returns: Json }
    }
    Enums: {
      app_role: "commish" | "member" | "admin" | "creator" | "beta"
      live_activity_sport:
        | "nfl"
        | "nba"
        | "mlb"
        | "nhl"
        | "ncaaf"
        | "ncaam"
        | "ncaaw"
        | "fantasy"
        | "soccer"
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
      app_role: ["commish", "member", "admin", "creator", "beta"],
      live_activity_sport: [
        "nfl",
        "nba",
        "mlb",
        "nhl",
        "ncaaf",
        "ncaam",
        "ncaaw",
        "fantasy",
        "soccer",
      ],
    },
  },
} as const
