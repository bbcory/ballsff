import { createFileRoute } from "@tanstack/react-router";

/**
 * Every 30 minutes: the Post Agent (post-agent.server.ts). Plans today and tomorrow, writes and
 * fact-checks the posts due in the next day, hands rendered ones to Buffer, checks what went out,
 * and sends the nightly summary. Replaced the content calendar's planner on Dec 16, 2026 (the
 * schedule kept its old name so no database timer had to change).
 */
export const Route = createFileRoute("/api/public/hooks/content-plan")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("content-plan", 110_000, async () => {
          const { runPostAgent } = await import("@/lib/post-agent.server");
          return runPostAgent();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
