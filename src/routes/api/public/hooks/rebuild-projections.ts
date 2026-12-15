import { createFileRoute } from "@tanstack/react-router";

/**
 * Rebuild our own projections for a week. Also refreshes the usage grain for
 * the most recently completed week so new roles feed straight into the model.
 * Optional body: { season, week, skipUsage }.
 */
export const Route = createFileRoute("/api/public/hooks/rebuild-projections")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        // Only the scheduled daily run (no week in the body) is recorded; a hand-run for one week is not.
        const asked = (await request.clone().json().catch(() => ({}))) as { week?: number };
        // The whole run is recorded (job_locks) so Health and the Agent HQ can see when it last ran.
        const { recorded } = await import("@/lib/job-guard.server");
        return recorded(asked.week == null ? "rebuild-projections-daily" : null, 15 * 60_000, async () => {
        const { currentWeek } = await import("@/lib/lineup.server");
        const { buildUsageWeek } = await import("@/lib/usage.server");
        const { rebuildProjections } = await import("@/lib/projection.server");

        const body = (await request.json().catch(() => ({}))) as { season?: number; week?: number; skipUsage?: boolean };
        const state = await currentWeek();
        const season = body.season ?? state.season;
        const week = body.week ?? state.week;

        let usage = 0;
        // Last week's usage rows, at most every six hours (Dec 12, 2026 audit): this rewrote about two
        // thousand rows on every scheduled run for a week that is already final.
        if (!body.skipUsage && week > 1) {
          const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
          const { data: mark } = await db.from("site_settings").select("value").eq("key", "usage_built").maybeSingle();
          const v = (mark?.value ?? {}) as { season?: number; week?: number; at?: string };
          const fresh = v.season === season && v.week === week - 1 && Date.now() - (Date.parse(v.at ?? "") || 0) < 6 * 3_600_000;
          if (!fresh || body.week != null) {
            usage = await buildUsageWeek(season, week - 1).catch(() => 0);
            if (usage > 0) await db.from("site_settings").upsert({ key: "usage_built", value: { season, week: week - 1, at: new Date().toISOString() } as never, updated_at: new Date().toISOString() }, { onConflict: "key" });
          }
        }

        // Learn from the weeks that have finished before re-projecting, so each
        // rebuild uses the sharpest settings we have.
        let learned: string[] = [];
        if (week > 1) {
          const { learnFromWeeks } = await import("@/lib/projection-learning.server");
          const result = await learnFromWeeks(season, week - 1).catch(() => null);
          learned = result?.positions.filter((p) => p.accepted).map((p) => p.position) ?? [];
        }

        // Each new factor (style matchups, hand-offs, QB changes) stays on only
        // while it beats the projection without it on recent finished weeks.
        let factors: unknown = null;
        if (week > 2) {
          const { checkFactors } = await import("@/lib/projection.server");
          factors = await checkFactors(season, week - 1).then((r) => r.flags).catch(() => null);
        }

        const result = await rebuildProjections(season, week);
        // Next week too, so looking ahead (My Team's next week, the Lab) uses the model, including
        // who is starting at QB, instead of a rough recent-form guess. Only on scheduled runs.
        const next = body.week == null && week < 18 ? await rebuildProjections(season, week + 1).catch((e) => ({ error: String(e) })) : null;


        return new Response(JSON.stringify({ ok: true, usage, learned, factors, ...result, next }), {
          headers: { "Content-Type": "application/json" },
        });
        });
      },
    },
  },
});
