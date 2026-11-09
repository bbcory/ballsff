import { createFileRoute } from "@tanstack/react-router";

/** Lab alerts for Sleeper / ESPN / MyFantasyLeague teams added in the Lab. Every 20 minutes. */
export const Route = createFileRoute("/api/public/hooks/lab-alerts")({
  server: { handlers: { POST: async ({ request }) => {
    const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
    const denied = await requireJobToken(request);
    if (denied) return denied;
    const outcome = await runJob("lab-alerts", 110_000, async () => {
      const { runLabAlerts } = await import("@/lib/lab-alerts.server");
      return runLabAlerts();
    });
    return Response.json(outcome);
  } } },
});
