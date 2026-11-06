import { createFileRoute } from "@tanstack/react-router";

/** Daily: push the site admin a summary of app errors from the last day, and clear rows older than 30 days. */
export const Route = createFileRoute("/api/public/hooks/error-digest")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("error-digest", 120_000, async () => {
          const { runErrorDigest } = await import("@/lib/automation.server");
          return runErrorDigest();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
