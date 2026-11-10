import { createFileRoute } from "@tanstack/react-router";

/** Every 10 minutes: ESPN trades, pickups/drops and changed lineups into the featured league. */
export const Route = createFileRoute("/api/public/hooks/espn-sweep")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("espn-sweep", 110_000, async () => {
          const { sweepEspn } = await import("@/lib/espn-sweep.server");
          return sweepEspn();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
