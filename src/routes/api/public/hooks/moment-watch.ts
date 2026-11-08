import { createFileRoute } from "@tanstack/react-router";

/** Every 10 minutes: turn huge individual nights (rare BB Scores, milestones) into ready-to-approve Big moment posts. */
export const Route = createFileRoute("/api/public/hooks/moment-watch")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("moment-watch", 110_000, async () => {
          const { watchMoments } = await import("@/lib/content-calendar.server");
          return watchMoments();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
