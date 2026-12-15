import { createFileRoute } from "@tanstack/react-router";

/** Nightly standings rebuild for every league in the Live Scores area. */
export const Route = createFileRoute("/api/public/hooks/refresh-standings")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        // The whole run is recorded (job_locks) so Health and the Agent HQ can see when it last ran.
        const { recorded } = await import("@/lib/job-guard.server");
        return recorded("refresh-standings", 10 * 60_000, async () => {
        const { syncStandings } = await import("@/lib/sports-scores.server");
        const { SPORT_KEYS } = await import("@/lib/sports-config");
        const results = await Promise.all(
          SPORT_KEYS.map(async (sport) => ({ sport, ...(await syncStandings(sport).catch(() => ({ ok: false, rows: 0 }))) })),
        );
        // Mirror ESPN schedule edits (current + upcoming weeks) for the linked league.
        await (async () => {
          const lab = await import("@/lib/admin-trade-lab.server");
          await (await import("@/lib/espn-import.server")).syncEspnFinalScores(await lab.bigBallsLeagueId());
        })().catch(() => undefined);
        return new Response(JSON.stringify({ ok: true, results }), {
          headers: { "Content-Type": "application/json" },
        });
        });
      },
    },
  },
});
