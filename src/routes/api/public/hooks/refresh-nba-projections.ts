import { createFileRoute } from "@tanstack/react-router";

/** Rebuilds basketball daily projections and grades finished days. Public data only; idempotent. */
export const Route = createFileRoute("/api/public/hooks/refresh-nba-projections")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { guardPublicJob } = await import("@/lib/job-guard.server");
        const gate = await guardPublicJob(request, "refresh-nba-projections");
        if (gate.denied) return gate.denied;
        const { buildNbaDailyProjections, gradeNbaProjections } = await import("@/lib/nba-projections.server");
        const graded = await gradeNbaProjections().catch((e) => ({ error: String(e) }));
        const built = await buildNbaDailyProjections().catch((e) => ({ error: String(e) }));
        return new Response(JSON.stringify({ ok: true, graded, built }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
