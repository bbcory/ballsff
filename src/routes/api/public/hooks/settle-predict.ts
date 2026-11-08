import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduled Predict upkeep: posts fresh lines and grades finished markets and
 * mini games. Everything is idempotent, so repeat calls are harmless.
 */
export const Route = createFileRoute("/api/public/hooks/settle-predict")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { guardPublicJob } = await import("@/lib/job-guard.server");
        const gate = await guardPublicJob(request, "settle-predict");
        if (gate.denied) return gate.denied;
        const { predictEnabledServer } = await import("@/lib/predict-flag.functions");
        if (!(await predictEnabledServer())) return Response.json({ ok: true, skipped: "predict off" });
        const predict = await import("@/lib/predict.server");
        const mini = await import("@/lib/mini.server");

        let synced = 0;
        for (const sport of predict.PREDICT_SPORTS) {
          synced += await predict.syncSlate(sport).catch(() => 0);
        }

        const settled = await predict.settleDue().catch(() => ({ locked: 0, graded: 0, voided: 0 }));
        const minis = await mini.gradeMiniRuns().catch(() => 0);

        return new Response(JSON.stringify({ ok: true, synced, ...settled, minis }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
