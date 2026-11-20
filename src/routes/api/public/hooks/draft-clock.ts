import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduled draft clock (every minute). Autopicks for any team whose pick
 * clock ran out, so slow drafts keep moving when nobody has the room open.
 * Each league's expired clock is claimed before picking, so this can overlap
 * safely with draft rooms doing the same check.
 */
export const Route = createFileRoute("/api/public/hooks/draft-clock")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("draft-clock", 55_000, async () => {
          const { expiredDraftLeagues, sweepExpiredPick } = await import("@/lib/engine.server");
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const results: { leagueId: string; ok: boolean; error?: string }[] = [];

          // Scheduled drafts: reminders and automatic starts (before clocks, so a draft
          // that starts this minute is live for the clock sweep below).
          const { sweepDraftSchedules } = await import("@/lib/draft-schedule.server");
          const schedules = await sweepDraftSchedules().catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));

          // Nightly trivia show: the 7:50 PM push and payouts (quick reads; question writing runs in refresh-reminders).
          const trivia = await import("@/lib/trivia-show.server").then((m) => m.triviaTick()).catch((e) => ({ error: e instanceof Error ? e.message : String(e) }));

          for (const leagueId of await expiredDraftLeagues()) {
            try {
              await sweepExpiredPick(leagueId);
              results.push({ leagueId, ok: true });
            } catch (error) {
              results.push({ leagueId, ok: false, error: error instanceof Error ? error.message : String(error) });
            }
          }

          const { data: hoops } = await supabaseAdmin
            .from("hoops_leagues")
            .select("league_id")
            .eq("status", "drafting")
            .eq("paused", false)
            .not("pick_expires_at", "is", null)
            .lte("pick_expires_at", new Date().toISOString())
            .limit(25);
          if (hoops?.length) {
            const { sweepHoopsDraftClock } = await import("@/lib/hoops.server");
            for (const row of hoops) {
              const leagueId = row.league_id as string;
              try {
                await sweepHoopsDraftClock(leagueId);
                results.push({ leagueId, ok: true });
              } catch (error) {
                results.push({ leagueId, ok: false, error: error instanceof Error ? error.message : String(error) });
              }
            }
          }

          const failed = results.filter((r) => !r.ok);
          if (failed.length) console.error("draft-clock failures", failed);
          return { swept: results.length, failed: failed.length, schedules, trivia };
        });
        return new Response(
          JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }),
          { headers: { "Content-Type": "application/json" } },
        );
      },
    },
  },
});
