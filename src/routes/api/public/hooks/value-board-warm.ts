import { createFileRoute } from "@tanstack/react-router";

/** Every 2 hours: rebuild each active league's trade value board when its saved copy is 3+ hours old, so the trade screens open instantly. */
export const Route = createFileRoute("/api/public/hooks/value-board-warm")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("value-board-warm", 120_000, async () => {
          const { warmValueBoards } = await import("@/lib/automation.server");
          return warmValueBoards();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
