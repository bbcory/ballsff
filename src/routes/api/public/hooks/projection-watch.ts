import { createFileRoute } from "@tanstack/react-router";

/** Every 30 minutes Tuesday night–Monday: alert managers when a rostered player's projection falls sharply after the week opened. */
export const Route = createFileRoute("/api/public/hooks/projection-watch")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("projection-watch", 120_000, async () => {
          const { runProjectionWatch } = await import("@/lib/automation.server");
          return runProjectionWatch();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
