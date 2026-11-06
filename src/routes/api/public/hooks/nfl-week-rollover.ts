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
        // Kicker streams drive data: catch up once if this season's snapshot predates it.
        if (mode === "rollover") {
          await runJob("pbp-kicking-backfill", 10 * 60_000, async () => {
            const { currentWeek } = await import("@/lib/lineup.server");
            const { season } = await currentWeek();
            return (await import("@/lib/pbp-context.server")).backfillKickingContext(season);
          }).catch((err) => console.error("[rollover] kicking backfill", err));
        }
        return new Response(JSON.stringify({ ok: true, mode, ...out }), { headers: { "Content-Type": "application/json" } });
      },
    },
  },
});
