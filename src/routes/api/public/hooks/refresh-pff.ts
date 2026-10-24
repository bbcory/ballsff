import { createFileRoute } from "@tanstack/react-router";

/**
 * Weekly PFF Pro sync (NFL, then college): fills missing finished weeks and
 * re-pulls the latest one, then rebuilds the season cache used by Player
 * Trends and projections. Bounded weeks per call; leased so runs never pile up.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-pff")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const url = new URL(request.url);
        const league = url.searchParams.get("league") === "ncaa" ? "ncaa" : "nfl";
        const maxWeeks = Math.min(4, Math.max(1, Number(url.searchParams.get("weeks")) || 2));
        const { currentWeek } = await import("@/lib/lineup.server");
        const { syncPff } = await import("@/lib/pff.server");
        const state = await currentWeek();
        const r = await runJob(`refresh-pff-${league}`, 280_000, () => syncPff(league, state.season, Math.max(0, state.week - 1), maxWeeks));
        return Response.json(r.skipped ? { ok: true, skipped: "running" } : { ok: true, ...r.result, ms: r.ms });
      },
    },
  },
});
