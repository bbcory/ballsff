import { createFileRoute } from "@tanstack/react-router";

/**
 * QB splits data (every 10 minutes): refreshes the current season of nflverse
 * weekly game lines when its copy is over 20 hours old (`?force=1` refreshes it
 * now), then loads every missing past season that fits in about a minute.
 * Leased so runs never pile up.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-qb-splits")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const force = new URL(request.url).searchParams.get("force") === "1";
        const { syncQbSplits } = await import("@/lib/qb-splits.server");
        const r = await runJob("refresh-qb-splits", 110_000, () => syncQbSplits({ force }));
        return Response.json(r.skipped ? { ok: true, skipped: "running" } : { ok: true, ...r.result, ms: r.ms });
      },
    },
  },
});
