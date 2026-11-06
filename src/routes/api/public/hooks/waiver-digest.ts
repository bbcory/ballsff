import { createFileRoute } from "@tanstack/react-router";

/** Tuesday evening: one push per manager with their best waiver pickup, a FAAB bid range and who to drop. */
export const Route = createFileRoute("/api/public/hooks/waiver-digest")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("waiver-digest", 120_000, async () => {
          const { runWaiverDigest } = await import("@/lib/automation.server");
          return runWaiverDigest();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
