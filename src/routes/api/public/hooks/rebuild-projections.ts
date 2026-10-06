import { createFileRoute } from "@tanstack/react-router";

/**
 * Rebuild our own projections for a week. Also refreshes the usage grain for
 * the most recently completed week so new roles feed straight into the model.
 * Optional body: { season, week, skipUsage }.
 */
export const Route = createFileRoute("/api/public/hooks/rebuild-projections")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const { currentWeek } = await import("@/lib/lineup.server");
        const { buildUsageWeek } = await import("@/lib/usage.server");
        const { rebuildProjections } = await import("@/lib/projection.server");

        const body = (await request.json().catch(() => ({}))) as { season?: number; week?: number; skipUsage?: boolean };
        const state = await currentWeek();
        const season = body.season ?? state.season;
        const week = body.week ?? state.week;

        let usage = 0;
        if (!body.skipUsage && week > 1) usage = await buildUsageWeek(season, week - 1).catch(() => 0);

        // Learn from the weeks that have finished before re-projecting, so each
        // rebuild uses the sharpest settings we have.
        let learned: string[] = [];
        if (week > 1) {
          const { learnFromWeeks } = await import("@/lib/projection-learning.server");
          const result = await learnFromWeeks(season, week - 1).catch(() => null);
          learned = result?.positions.filter((p) => p.accepted).map((p) => p.position) ?? [];
        }

        const result = await rebuildProjections(season, week);


        return new Response(JSON.stringify({ ok: true, usage, learned, ...result }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
