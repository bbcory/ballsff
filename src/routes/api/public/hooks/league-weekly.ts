import { createFileRoute } from "@tanstack/react-router";

/**
 * Works through the per-league weekly queue (team strength, knockout cuts,
 * power rankings, trade retros, superlatives) a few leagues per call, and
 * queues daily-sport leagues whose matchup week just ended.
 * Scheduled every 5 minutes; does nothing when the queue is empty.
 */
export const Route = createFileRoute("/api/public/hooks/league-weekly")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("league-weekly", 120_000, async () => {
          const { maybeQueueFinalize, processLeagueWeeklyQueue, queueDailySportWeeks } = await import("@/lib/league-weekly.server");
          const finalize = await maybeQueueFinalize();
          // NBA/NHL/MLB/college leagues turn over the day after their own matchup week ends.
          const daily = await queueDailySportWeeks().catch((e) => {
            console.error("[league-weekly] daily queue", e);
            return { queued: 0 };
          });
          // League rule votes whose time is up get decided even if nobody opens the page.
          const { settleDueRuleVotes } = await import("@/lib/rule-votes.server");
          const rules = await settleDueRuleVotes().catch(() => ({ settled: 0 }));
          return { ...(await processLeagueWeeklyQueue(60_000)), finalizeQueued: finalize.queued, dailyQueued: daily.queued, ruleVotesSettled: rules.settled };
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
