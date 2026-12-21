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
          const [stats, projections, nextProjections, nextGames, lineups, tradesExpiring] = await Promise.all([
            syncWeekStats(state.season, state.week).catch(() => null),
            syncWeekProjections(state.season, state.week).catch(() => null),
            // Next week too: it was pulled once and never again, so news (a new starter) never reached it.
            state.week < 18 ? syncWeekProjections(state.season, state.week + 1).catch(() => null) : Promise.resolve(null),
            // Next week's kickoff times, at most hourly. Only the current week was ever refreshed, so times the NFL set
            // later stayed as the feed's placeholder until the Tuesday rollover (Dec 21, 2026: four Week 16 games,
            // two of them Saturday, read "Sun 12:00 AM" all week). Kickoffs are what lineups lock on.
            state.week < 18 ? import("@/lib/nfl-live.server").then((m) => m.syncGames(state.season, state.week + 1, 60 * 60_000)).catch(() => null) : Promise.resolve(null),
            // Auto-sub first (auto-sub.server), so a lineup it fixed doesn't also get a "fix your lineup" alert.
            import("@/lib/auto-sub.server").then((m) => m.runAutoSubs()).catch(() => null).then(() => sweepLineupAlerts()).catch(() => null),
            sweepTradeExpiry().catch(() => null),
            // Accepted trades go through when their time comes, even if nobody opens Trades.
            import("@/lib/transactions.server").then((m) => m.settleAllDueTrades()).catch(() => null),
          ]);
          // The outside weekly number moved a lot for someone (a new starter, a teammate ruled out) with no
          // injury tag changing on our side: rebuild now, not at the next scheduled run. Before, a
          // backup could sit at his old number for hours after the news was priced in elsewhere.
          // Not while games are on: numbers for teams that kicked off are final, and the outside number shifts all day.
          if (projections && typeof projections === "object" && Number((projections as { moved?: number }).moved ?? 0) > 0 && !(await import("@/lib/busy-window")).nflBusyWindow()) {
            await import("@/lib/news.server").then((m) => m.requestProjectionRebuild()).catch(() => null);
          }
          // Trade deadline reminders (three days, one day, three hours before), once each per league.
          await import("@/lib/transactions.server").then((m) => m.tradeDeadlineReminders()).catch(() => null);
          // Offers nobody answered within the league's window close on their own.
          await import("@/lib/transactions.server").then((m) => m.expireStaleOffers()).catch(() => null);
          // Projection moves: keep the "before" copy of next week current until kickoff,
          // and run Monday's 12 AM update once Sunday's games are final (stats synced just above).
          const projectionMoves = await import("@/lib/projection-moves.server").then((m) => m.projectionMovesTick()).catch((e) => ({ error: String(e) }));
          // BB projections for the weeks after next, rebuilt each night after midnight ET, one
          // week per run (skipped on a run that already did a heavy projection rebuild).
          const heavy = projectionMoves && typeof projectionMoves === "object" && ("after" in projectionMoves || "catchUp" in projectionMoves);
          const lookAhead = heavy ? { skipped: "projection moves ran" } : await import("@/lib/projection-ahead.server").then((m) => m.lookAheadTick()).catch((e) => ({ error: String(e) }));
          const { refreshPublicLab } = await import("@/lib/public-lab.server");
          const publicLab = await refreshPublicLab().catch(() => null);
          // Nightly trivia: draft tonight's and tomorrow's question sets for the admin to check.
          const triviaSets = await import("@/lib/trivia-show.server").then((m) => m.triviaWrite()).catch(() => null);
          // Playoff Leagues: keep the NFL playoff field and the postseason schedule (app weeks 19–22) fresh
          // from Week 17 on. The field stops changing once it's locked after Week 18.
          let playoff: unknown = null;
          if (state.week >= 17) {
            const { syncPlayoffField } = await import("@/lib/playoff-league.server");
            const { syncGames } = await import("@/lib/nfl-live.server");
            const field = await syncPlayoffField(state.season).catch((e) => ({ error: String(e) }));
            const games = state.week >= 18 ? await Promise.all([19, 20, 21, 22].map((w) => syncGames(state.season, w, 10 * 60_000).catch(() => null))) : null;
            // Official stats and projections for the playoff week (and the one before, for corrections).
            const { liveNflWeek, advancePlayoffLeagues } = await import("@/lib/playoff-league.server");
            const pw = await liveNflWeek(state).catch(() => state.week);
            let postStats: unknown = null;
            if (pw >= 19) {
              postStats = await Promise.all([pw, pw - 1].filter((w) => w >= 19).flatMap((w) => [syncWeekStats(state.season, w).catch(() => null), syncWeekProjections(state.season, w).catch(() => null)]));
            }
            // Bracket: scores, next round's matchups, results and BB Points (idempotent).
            const leagues = await advancePlayoffLeagues().catch((e) => ({ error: String(e) }));
            playoff = { field, games: games?.map((g) => (g && "games" in g ? g.games : 0)) ?? null, week: pw, postStats: Boolean(postStats), leagues };
          }
          // Card Pay morning alert: once a day from 7 AM Eastern (does nothing before then or once sent).
          const { sendCardPayDigest } = await import("@/lib/cards.server");
          const cardPay = await sendCardPayDigest().catch(() => null);
          return { season: state.season, week: state.week, stats, projections, nextProjections, nextGames, lineups, tradesExpiring, publicLab, cardPay, playoff, triviaSets, projectionMoves, lookAhead };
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
