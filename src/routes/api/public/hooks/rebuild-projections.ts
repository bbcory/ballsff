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
        const { currentWeek } = await import("@/lib/lineup.server");
        const { buildUsageWeek } = await import("@/lib/usage.server");
        const { rebuildProjections } = await import("@/lib/projection.server");

        const body = (await request.json().catch(() => ({}))) as { season?: number; week?: number; skipUsage?: boolean };
        const state = await currentWeek();
        const season = body.season ?? state.season;
        const week = body.week ?? state.week;

        let usage = 0;
        if (!body.skipUsage && week > 1) usage = await buildUsageWeek(season, week - 1).catch(() => 0);
        const result = await rebuildProjections(season, week);

        return new Response(JSON.stringify({ ok: true, usage, ...result }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
