import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduled waiver run. Settles every league's cleared claims.
 * Called by our own scheduler; it only ever touches claims whose waiver
 * period has already expired, so repeat calls are harmless.
 */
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
        const { data: leagues } = await supabaseAdmin.from("leagues").select("id");

        let awarded = 0;
        for (const l of leagues ?? []) {
          const res = await processWaivers(l.id).catch(() => ({ awarded: 0 }));
          awarded += res.awarded ?? 0;
        }

        return { leagues: (leagues ?? []).length, awarded };
        });
        return new Response(JSON.stringify({ ok: true, ...(outcome.skipped ? { skipped: "already running" } : outcome.result) }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
