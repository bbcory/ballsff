import { createFileRoute } from "@tanstack/react-router";

/** Every 10 minutes during NFL games: alert leagues when history is about to be made. */
export const Route = createFileRoute("/api/public/hooks/record-watch")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("record-watch", 120_000, async () => {
          const { runRecordWatch } = await import("@/lib/record-watch.server");
          return runRecordWatch();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
