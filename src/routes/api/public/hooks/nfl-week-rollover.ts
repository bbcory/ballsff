import { createFileRoute } from "@tanstack/react-router";

/** Tuesday NFL fantasy switchover. Body: { mode?: "rollover" | "touchup" }. Idempotent per week. */
export const Route = createFileRoute("/api/public/hooks/nfl-week-rollover")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const body = (await request.json().catch(() => ({}))) as { mode?: string };
        const mode = body.mode === "touchup" ? "touchup" : "rollover";
        const { runNflRollover } = await import("@/lib/nfl-rollover.server");
        const out = await runJob(`nfl-week-${mode}`, 20 * 60_000, () => runNflRollover(mode));
        return new Response(JSON.stringify({ ok: true, mode, ...out }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
