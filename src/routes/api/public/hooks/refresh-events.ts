import { createFileRoute } from "@tanstack/react-router";

/**
 * Keeps NASCAR, F1, golf and tennis boards fresh with nobody watching, so the
 * sport strip's live badges, alerts and first opens don't wait on a viewer.
 * While an event is live its detail (timing, leaderboard, draw) is refreshed
 * every 5 seconds for most of the minute. Reads go through event_snapshots,
 * so viewers and this job share one upstream read per cadence. Also keeps
 * today's soccer slate fresh across every competition (cron otherwise only
 * refreshes the Premier League) and runs event alerts.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-events")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;

        const outcome = await runJob("refresh-events", 55_000, async () => {
          const { getEventBoard, getEventDetail } = await import("@/lib/event-sports.server");
          const { EVENT_COMPETITIONS } = await import("@/lib/event-sports-types");
          const started = Date.now();
          const sports = ["nascar", "f1", "golf", "tennis"] as const;

          const boards = await Promise.all(
            sports.flatMap((sport) =>
              EVENT_COMPETITIONS[sport].map(async (c) => {
                const board = await getEventBoard(sport, c.id).catch(() => ({ events: [] as Array<{ id: string; state: string }> }));
                return { sport, competition: c.id, live: board.events.filter((e) => e.state === "in").map((e) => e.id) };
              }),
            ),
          );
          const live = boards.flatMap((b) => b.live.map((id) => ({ sport: b.sport, competition: b.competition, id })));

          // Soccer: refresh every competition that has a match today.
          const soccer = await (async () => {
            const { refreshSoccerToday } = await import("@/lib/soccer-day.server");
            return refreshSoccerToday().catch(() => null);
          })();

          let alerts: unknown = null;
          let passes = 0;
          // Live details every ~5 s, finishing well inside the cron timeout.
          while (live.length > 0 && Date.now() - started < 40_000) {
            passes += 1;
            const details = await Promise.all(live.map((e) => getEventDetail(e.sport, e.competition, e.id).catch(() => null)));
            const { runEventAlerts } = await import("@/lib/event-alerts.server");
            alerts = await runEventAlerts(details.filter(Boolean) as never).catch(() => null);
            await new Promise((r) => setTimeout(r, 5_000));
          }

          return { boards: boards.map((b) => `${b.sport}:${b.competition}:${b.live.length}`), passes, soccer, alerts, ms: Date.now() - started };
        });

        if (outcome.skipped) {
          return new Response(JSON.stringify({ ok: true, skipped: "already running" }), { headers: { "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({ ok: true, ...outcome.result, ms: outcome.ms }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
