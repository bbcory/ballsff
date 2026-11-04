-- Batch 4 / L1: delete everything tied to a user when they delete their account.
-- Personal data is deleted. Shared league records (trades, transactions, leagues,
-- league history) keep the row and only lose the link to the person. Each step runs
-- on its own, so one missing table or column never stops the rest; failures are
-- returned so the server can log them. Server-only.
CREATE OR REPLACE FUNCTION public.delete_user_data(_user_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  step record;
  failures jsonb := '[]'::jsonb;
  done integer := 0;
BEGIN
  IF _user_id IS NULL THEN RAISE EXCEPTION 'user id required'; END IF;

  FOR step IN
    SELECT * FROM (VALUES
      -- Personal data: delete.
      ('delete', 'app_update_reads', 'user_id'),
      ('delete', 'attendance', 'user_id'),
      ('delete', 'badge_progress', 'user_id'),
      ('delete', 'blocked_users', 'user_id'),
      ('delete', 'blocked_users', 'blocked_user_id'),
      ('delete', 'chat_reactions', 'user_id'),
      ('delete', 'chat_reads', 'user_id'),
      ('delete', 'creator_content', 'owner_id'),
      ('delete', 'creator_rankings_boards', 'creator_id'),
      ('delete', 'creator_rankings_publications', 'creator_id'),
      ('delete', 'daily_pick_entries', 'user_id'),
      ('delete', 'dm_participants', 'user_id'),
      ('delete', 'dm_reactions', 'user_id'),
      ('delete', 'feedback_submissions', 'user_id'),
      ('delete', 'game_alert_prefs', 'user_id'),
      ('delete', 'game_conversation_reactions', 'user_id'),
      ('delete', 'game_conversations', 'user_id'),
      ('delete', 'game_follows', 'user_id'),
      ('delete', 'game_predictions', 'user_id'),
      ('delete', 'game_watching', 'user_id'),
      ('delete', 'lab_poll_votes', 'user_id'),
      ('delete', 'lab_polls', 'owner_id'),
      ('delete', 'lab_saved_trades', 'user_id'),
      ('delete', 'lab_teams', 'user_id'),
      ('delete', 'league_invites', 'invitee_id'),
      ('delete', 'league_trade_votes', 'user_id'),
      ('delete', 'live_activity_follows', 'user_id'),
      ('delete', 'live_activity_preferences', 'user_id'),
      ('delete', 'live_activity_registrations', 'user_id'),
      ('delete', 'matchup_messages', 'user_id'),
      ('delete', 'message_requests', 'sender_id'),
      ('delete', 'message_requests', 'recipient_id'),
      ('delete', 'mini_game_picks', 'user_id'),
      ('delete', 'notification_preferences', 'user_id'),
      ('delete', 'player_news_follows', 'user_id'),
      ('delete', 'player_watchlist', 'user_id'),
      ('delete', 'predict_ledger', 'user_id'),
      ('delete', 'predict_mini_daily', 'user_id'),
      ('delete', 'predict_mini_meta', 'user_id'),
      ('delete', 'predict_mini_runs', 'user_id'),
      ('delete', 'predict_picks', 'user_id'),
      ('delete', 'predict_user_items', 'user_id'),
      ('delete', 'predict_wallets', 'user_id'),
      ('delete', 'profile_honors', 'user_id'),
      ('delete', 'push_device_tokens', 'user_id'),
      ('delete', 'social_events', 'user_id'),
      ('delete', 'social_events', 'actor_id'),
      ('delete', 'sports_follows', 'user_id'),
      ('delete', 'user_activity_events', 'user_id'),
      ('delete', 'user_badge_showcase', 'user_id'),
      ('delete', 'user_badges', 'user_id'),
      ('delete', 'user_follows', 'follower_id'),
      ('delete', 'user_follows', 'followed_id'),
      ('delete', 'user_inventory', 'user_id'),
      ('delete', 'user_notifications', 'user_id'),
      ('delete', 'user_preferences', 'user_id'),
      ('delete', 'user_sessions', 'user_id'),
      ('delete', 'user_showcase', 'user_id'),
      ('delete', 'user_sport_prefs', 'user_id'),
      ('delete', 'user_taunts', 'sender_id'),
      ('delete', 'user_taunts', 'target_user_id'),
      ('delete', 'content_reports', 'reporter_id'),
      ('delete', 'team_branding', 'owner_user_id'),
      -- Shared league records: keep the row, drop the link to the person.
      ('unlink', 'teams_v2', 'owner_user_id'),
      ('unlink', 'superlative_wins', 'user_id'),
      ('unlink', 'league_trades', 'proposed_by'),
      ('unlink', 'league_trades', 'resolved_by'),
      ('unlink', 'league_transactions', 'created_by'),
      ('unlink', 'league_waiver_claims', 'created_by'),
      ('unlink', 'league_expansions', 'created_by'),
      ('unlink', 'leagues', 'created_by'),
      ('unlink', 'draft_order_reveals', 'created_by'),
      ('unlink', 'dm_threads', 'created_by'),
      ('unlink', 'app_updates', 'created_by'),
      ('unlink', 'trades', 'proposed_by'),
      ('unlink', 'waiver_claims', 'created_by'),
      ('unlink', 'content_reports', 'resolved_by')
    ) AS s(action, tbl, col)
  LOOP
    IF to_regclass('public.' || step.tbl) IS NULL OR NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = step.tbl AND column_name = step.col
    ) THEN
      CONTINUE;
    END IF;
    BEGIN
      IF step.action = 'delete' THEN
        EXECUTE format('DELETE FROM public.%I WHERE %I = $1', step.tbl, step.col) USING _user_id;
      ELSE
        EXECUTE format('UPDATE public.%I SET %I = NULL WHERE %I = $1', step.tbl, step.col, step.col) USING _user_id;
      END IF;
      done := done + 1;
    EXCEPTION WHEN others THEN
      failures := failures || jsonb_build_object('table', step.tbl, 'column', step.col, 'error', SQLERRM);
    END;
  END LOOP;

  RETURN jsonb_build_object('steps', done, 'failures', failures);
END $$;
REVOKE ALL ON FUNCTION public.delete_user_data(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_data(uuid) TO service_role;
