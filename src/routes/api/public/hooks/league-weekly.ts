import { createFileRoute } from "@tanstack/react-router";

/**
 * Works through the per-league weekly queue (team strength, knockout cuts,
 * power rankings, trade retros, superlatives) a few leagues per call.
 * Scheduled every 5 minutes; does nothing when the queue is empty.
 */
export const Route = createFileRoute("/api/public/hooks/league-weekly")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("league-weekly", 120_000, async () => {
          const { maybeQueueFinalize, processLeagueWeeklyQueue } = await import("@/lib/league-weekly.server");
          const finalize = await maybeQueueFinalize();
          return { ...(await processLeagueWeeklyQueue(60_000)), finalizeQueued: finalize.queued };
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
