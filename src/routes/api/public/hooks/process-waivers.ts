import { pagedQuery } from "@/lib/paged-read";
import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduled waiver run (every 15 minutes). Only leagues with pending claims
 * or players whose waiver period has ended are visited, longest-waiting
 * first, inside a time budget. Leagues left over are picked up on the next
 * run; each league only processes once per day after its set time, so repeat
 * calls are harmless. Failures are recorded and returned, never swallowed.
 */
const BUDGET_MS = 90_000;

export const Route = createFileRoute("/api/public/hooks/process-waivers")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
        const denied = await requireJobToken(request);
        if (denied) return denied;
        const outcome = await runJob("process-waivers", 120_000, async () => {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { processWaivers } = await import("@/lib/waivers.server");
          const started = Date.now();

          const ids = new Set<string>();
          const { data: claims } = await pagedQuery(supabaseAdmin
            .from("league_waiver_claims")
            .select("league_id")
            .eq("status", "pending"), 5000);
          for (const c of claims ?? []) ids.add(c.league_id as string);
          const { data: assets } = await pagedQuery(supabaseAdmin
            .from("league_waiver_assets")
            .select("league_id")
            .lte("waiver_until", new Date().toISOString()), 5000);
          for (const a of assets ?? []) ids.add(a.league_id as string);

          // Longest since its last run goes first, so no league is starved as the count grows.
          const { data: settings } = ids.size
            ? await supabaseAdmin.from("league_settings").select("league_id, waivers_processed_at").in("league_id", [...ids])
            : { data: [] as { league_id: string; waivers_processed_at: string | null }[] };
          const last = new Map((settings ?? []).map((s) => [s.league_id as string, s.waivers_processed_at ?? ""]));
          const ordered = [...ids].sort((a, b) => (last.get(a) ?? "").localeCompare(last.get(b) ?? ""));

          let awarded = 0;
          let visited = 0;
          const failures: { leagueId: string; error: string }[] = [];
          for (const leagueId of ordered) {
            if (Date.now() - started > BUDGET_MS) break;
            visited++;
            try {
              const res = await processWaivers(leagueId);
              awarded += res.awarded ?? 0;
            } catch (error) {
              failures.push({ leagueId, error: error instanceof Error ? error.message.slice(0, 200) : String(error) });
            }
          }
          if (failures.length) console.error("[process-waivers] failures", failures);

          return { leagues: ordered.length, visited, remaining: ordered.length - visited, awarded, failures };
        });
        return new Response(JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
