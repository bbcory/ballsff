import { createFileRoute } from "@tanstack/react-router";

/** Nightly table cleanup (scheduled in migration 0211). Each step is independent and bounded. */
export const Route = createFileRoute("/api/public/hooks/cleanup-nightly")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        try {
          const result = await runJob("cleanup-nightly", 100_000, async () => {
            const { runNightlyCleanup } = await import("@/lib/cleanup.server");
            return runNightlyCleanup();
          });
          return Response.json({ ok: true, ...result });
        } catch (error) {
          return Response.json({ ok: false, error: error instanceof Error ? error.message : "failed" }, { status: 500 });
        }
      },
    },
  },
});
