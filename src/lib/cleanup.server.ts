import { pagedQuery } from "@/lib/paged-read";
/**
 * Nightly cleanup (hooks/cleanup-nightly, 4:17 AM Eastern). Keeps the busiest
 * tables from growing forever. Every step is bounded, independent, and logs
 * its own failure without stopping the others.
 *
 * notification_log is NOT swept wholesale: some of its keys are permanent
 * "send once ever" markers (welcome messages). Only the high-volume chat push
 * keys are removed.
 */

const DAY = 86_400_000;

type Step = { name: string; run: () => Promise<number | null> };

export async function runNightlyCleanup() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
  const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

  const del = async (table: string, build: (q: any) => any) => {
    const { count, error } = await build(db.from(table).delete({ count: "exact" }));
    if (error) throw new Error(`${table}: ${error.message}`);
    return count ?? 0;
  };

  const steps: Step[] = [
    // Activity: 60 days is plenty to scroll back through.
    { name: "user_notifications", run: () => del("user_notifications", (q) => q.lt("created_at", ago(60))) },
    { name: "game_alert_log", run: () => del("game_alert_log", (q) => q.lt("created_at", ago(14))) },
    { name: "chat_push_keys", run: () => del("notification_log", (q) => q.like("dedupe_key", "chat-push:%").lt("created_at", ago(2))) },
    { name: "rate_limit_hits", run: () => del("rate_limit_hits", (q) => q.lt("hit_at", ago(2))) },
    { name: "live_watch_starts", run: () => del("live_watch_starts", (q) => q.lt("started_at", ago(2))) },
    // Games: Unlimited runs started and never finished (Dailies stay so a day's attempt is kept); duels nobody joined.
    { name: "games_runs_open", run: () => del("games_runs", (q) => q.eq("status", "open").eq("mode", "unlimited").lt("created_at", ago(3))) },
    { name: "games_duels_stale", run: () => del("games_duels", (q) => q.eq("status", "waiting").lt("created_at", ago(7))) },
    // Gameday: games nobody ever played (finished ones are people's history and stay).
    { name: "gameday_matches_unplayed", run: () => del("gameday_matches", (q) => q.in("status", ["lobby", "expired"]).lt("created_at", ago(3))) },
    // Locked-out requests: closed ones after 30 days, anything after 90.
    { name: "support_requests_closed", run: () => del("support_requests", (q) => q.neq("status", "open").lt("created_at", ago(30))) },
    { name: "support_requests_old", run: () => del("support_requests", (q) => q.lt("created_at", ago(90))) },
    {
      // Follows for games that finished more than a day ago: the alert job reads every follow on every run.
      name: "game_alert_prefs",
      run: async () => {
        const { data: prefs } = await pagedQuery(db.from("game_alert_prefs").select("sport, competition, external_game_id"), 5000);
        const games = [...new Map((prefs ?? []).map((p: any) => [`${p.sport}|${p.competition}|${p.external_game_id}`, p])).values()] as any[];
        let removed = 0;
        for (let i = 0; i < games.length; i += 100) {
          const chunk = games.slice(i, i + 100);
          const { data: done } = await db
            .from("sport_games")
            .select("sport, competition, external_id")
            .in("external_id", chunk.map((g) => g.external_game_id))
            .eq("status", "post")
            .lt("updated_at", ago(1));
          for (const g of (done ?? []) as any[]) {
            removed += await del("game_alert_prefs", (q) => q.eq("sport", g.sport).eq("competition", g.competition).eq("external_game_id", g.external_id));
          }
        }
        return removed;
      },
    },
  ];

  // Not cleanup, but nightly and cheap: check last week's scores against ESPN for the linked league.
  steps.push({ name: "bracket_events", run: async () => (await import("./brackets.server")).refreshActiveEvents() });
  // The 1st of the month: finish last month's Gameday seasons (badges, points, the champion's title). A few hundred people a night at most.
  steps.push({
    name: "gameday_seasons",
    run: async () => {
      const [{ gamedayStore }, { gamedayCore }] = await Promise.all([import("./gameday/store.server"), import("./gameday/core.server")]);
      const core = gamedayCore((await gamedayStore()).store);
      let paid = 0;
      for (let i = 0; i < 8; i++) {
        const n = await core.closeSeasons(25);
        paid += n;
        if (!n) break;
      }
      return paid;
    },
  });
  steps.push({ name: "season_finales", run: async () => (await (await import("./season-finale.server")).sweepSeasonFinales()).finalized });
  steps.push({ name: "projection_check", run: async () => { const r = await (await import("./projection-check.server")).runProjectionCheck(); return "mismatches" in r ? r.mismatches : 0; } });
  steps.push({ name: "scoring_check", run: async () => { const r = await (await import("./scoring-check.server")).runScoringCheck(); return "mismatches" in r ? r.mismatches : 0; } });

  // Agent HQ nightly checks (docs: src/lib/AGENTS.md "Agent HQ"): small reads, one settings row each. After the two checks above on purpose.
  steps.push({ name: "post_media", run: async () => (await import("./post-agent.server")).cleanOldMedia() });
  steps.push({ name: "hq_projection_fix", run: async () => (await import("./agent-hq-checks.server")).nightlyProjectionFix() });
  steps.push({ name: "hq_speed", run: async () => (await import("./agent-hq-checks.server")).nightlySpeed() });
  steps.push({ name: "hq_security", run: async () => (await import("./agent-hq-checks.server")).nightlySecurity() });
  steps.push({ name: "hq_league_audit", run: async () => (await import("./agent-hq-checks.server")).nightlyLeagueAudit() });
  steps.push({ name: "hq_card_economy", run: async () => (await import("./agent-hq-checks.server")).nightlyCardEconomy() });
  steps.push({ name: "hq_content", run: async () => (await import("./agent-hq-checks.server")).nightlyContentNudge() });

  // Last on purpose: a board import can be slow and must never hold up the steps above.
  steps.push({ name: "scouting", run: async () => { await (await import("./scouting.server")).scoutingNightly(); return 1; } });

  const results: Record<string, number | string> = {};
  for (const step of steps) {
    try {
      results[step.name] = (await step.run()) ?? 0;
    } catch (e) {
      // A table that isn't there yet (migration pending) just skips.
      results[step.name] = `skipped: ${e instanceof Error ? e.message.slice(0, 120) : "error"}`;
    }
  }
  return { results };
}
