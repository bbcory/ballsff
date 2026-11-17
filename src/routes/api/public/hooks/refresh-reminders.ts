import { createFileRoute } from "@tanstack/react-router";

/**
 * Slow fantasy maintenance: lineup problem nudges, expiring trade reminders,
 * the weekly stats/projections refresh, and the morning Card Pay alert. Runs every 15 minutes — none of
 * this needs to be live-grade, and keeping it off the fast paths is what
 * protects them.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;

        const outcome = await runJob("refresh-reminders", 300_000, async () => {
          const { currentWeek } = await import("@/lib/lineup.server");
          const { syncWeekStats, syncWeekProjections } = await import("@/lib/sleeper.server");
          const { sweepLineupAlerts } = await import("@/lib/lineup-alerts.server");
          const { sweepTradeExpiry } = await import("@/lib/trade-alerts.server");

          const state = await currentWeek();
          const [stats, projections, lineups, tradesExpiring] = await Promise.all([
            syncWeekStats(state.season, state.week).catch(() => null),
            syncWeekProjections(state.season, state.week).catch(() => null),
            sweepLineupAlerts().catch(() => null),
            sweepTradeExpiry().catch(() => null),
          ]);
          const { refreshPublicLab } = await import("@/lib/public-lab.server");
          const publicLab = await refreshPublicLab().catch(() => null);
          // Playoff Leagues: keep the NFL playoff field and the postseason schedule (app weeks 19–22) fresh
          // from Week 17 on. The field stops changing once it's locked after Week 18.
          let playoff: unknown = null;
          if (state.week >= 17) {
            const { syncPlayoffField } = await import("@/lib/playoff-league.server");
            const { syncGames } = await import("@/lib/nfl-live.server");
            const field = await syncPlayoffField(state.season).catch((e) => ({ error: String(e) }));
            const games = state.week >= 18 ? await Promise.all([19, 20, 21, 22].map((w) => syncGames(state.season, w, 10 * 60_000).catch(() => null))) : null;
            playoff = { field, games: games?.map((g) => (g && "games" in g ? g.games : 0)) ?? null };
          }
          // Card Pay morning alert: once a day from 7 AM Eastern (does nothing before then or once sent).
          const { sendCardPayDigest } = await import("@/lib/cards.server");
          const cardPay = await sendCardPayDigest().catch(() => null);
          return { season: state.season, week: state.week, stats, projections, lineups, tradesExpiring, publicLab, cardPay, playoff };
        });

        if (outcome.skipped) {
          return new Response(JSON.stringify({ ok: true, skipped: "already running" }), {
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ ok: true, ...outcome.result, ms: outcome.ms }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
