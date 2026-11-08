import { createFileRoute } from "@tanstack/react-router";

/**
 * Background worker for the BB Score history harvest. Each call chews through
 * a bounded slice of the queue and returns what it wrote, so a scheduler can
 * simply hit it on a loop until every sport reports "done".
 */
export const Route = createFileRoute("/api/public/hooks/backfill-grades")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { guardPublicJob } = await import("@/lib/job-guard.server");
        const gate = await guardPublicJob(request, "backfill-grades");
        if (gate.denied) return gate.denied;
        // Options only for callers with the job token.
        const body = (gate.trusted ? await request.json().catch(() => ({})) : {}) as { budgetMs?: number; sports?: string[] };
        const budget = Math.min(45_000, Math.max(5_000, body.budgetMs ?? 40_000));
        const { runBackfillBatch, backfillStatus } = await import("@/lib/bb-backfill.server");
        const result = await runBackfillBatch(budget, body.sports);

        return new Response(JSON.stringify({ ok: true, ...result, status: await backfillStatus() }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
