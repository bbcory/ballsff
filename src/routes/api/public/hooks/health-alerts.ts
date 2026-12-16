import { createFileRoute } from "@tanstack/react-router";

/** Every 5 minutes: push the site admin when a job fails, stops, or live scores go stale. */
export const Route = createFileRoute("/api/public/hooks/health-alerts")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("health-alerts", 60_000, async () => {
          const { runHealthAlerts } = await import("@/lib/health-alerts.server");
          return runHealthAlerts();
        });
        // Agent HQ safe fix: a frequent job that stopped is called once more, after this reply (never holds up the check).
        if (!outcome.skipped) {
          const origin = new URL(request.url).origin;
          const { runInBackground } = await import("@/lib/background.server");
          const rerun = async () => (await import("@/lib/agent-hq-checks.server")).rerunStoppedJobs(origin);
          // Where the server can't keep working after the reply, the re-run is finished before it (a failure never fails the check).
          if (!runInBackground(rerun)) await rerun().catch(() => undefined);
          // Agent HQ working desks: at most one due desk a check, under its own lease, finished before the reply.
          await runJob("agent-desks", 50_000, async () => (await import("@/lib/agent-desks.server")).runDueDesk()).catch(() => undefined);
        }
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
