import { createFileRoute } from "@tanstack/react-router";

/** Every 2 minutes: publish approved X posts whose time has come (exits at once when nothing is due). */
export const Route = createFileRoute("/api/public/hooks/social-publish")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("social-publish", 110_000, async () => {
          const { publishDue } = await import("@/lib/content-calendar.server");
          return publishDue();
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
