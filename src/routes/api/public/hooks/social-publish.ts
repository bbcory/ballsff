import { createFileRoute } from "@tanstack/react-router";

/**
 * Every 2 minutes: the Post Agent's quick pass (post-agent.server.ts tickPostAgent) — hands rendered
 * posts to Buffer and checks queued ones went out. Exits at once when nothing is waiting.
 * Replaced the approve-then-publish X poster on Dec 16, 2026 (same schedule name).
 */
export const Route = createFileRoute("/api/public/hooks/social-publish")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("social-publish", 110_000, async () => {
          const { tickPostAgent } = await import("@/lib/post-agent.server");
          return tickPostAgent();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
