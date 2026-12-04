import { createFileRoute } from "@tanstack/react-router";

/**
 * Prospect upkeep (Rookie Research Center): once a day the board sync, rank snapshot and
 * charting link; every run a small batch of college pages. Leased so runs never pile up.
 */
export const Route = createFileRoute("/api/public/hooks/refresh-prospects")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const { prospectsTick } = await import("@/lib/prospects.server");
        const r = await runJob("refresh-prospects", 100_000, () => prospectsTick());
        return Response.json(r.skipped ? { ok: true, skipped: "running" } : { ok: true, ...r.result, ms: r.ms });
      },
    },
  },
});
