import { createFileRoute } from "@tanstack/react-router";

/** Nightly standings rebuild for every league in the Live Scores area. */
export const Route = createFileRoute("/api/public/hooks/refresh-standings")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const { syncStandings } = await import("@/lib/sports-scores.server");
        const { SPORT_KEYS } = await import("@/lib/sports-config");
        const results = await Promise.all(
          SPORT_KEYS.map(async (sport) => ({ sport, ...(await syncStandings(sport).catch(() => ({ ok: false, rows: 0 }))) })),
        );
        return new Response(JSON.stringify({ ok: true, results }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
