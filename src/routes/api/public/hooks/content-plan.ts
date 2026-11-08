import { createFileRoute } from "@tanstack/react-router";

/** Every 30 minutes: keep the content calendar planned three weeks ahead, pick players for the next day and a half, remind whoever is assigned. */
export const Route = createFileRoute("/api/public/hooks/content-plan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("content-plan", 110_000, async () => {
          const { runContentPlan } = await import("@/lib/content-calendar.server");
          return runContentPlan();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
