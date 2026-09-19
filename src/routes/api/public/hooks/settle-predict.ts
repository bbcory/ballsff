import { createFileRoute } from "@tanstack/react-router";

/**
 * Scheduled Predict upkeep: posts fresh lines, grades finished markets and
 * mini games, expires worn titles and snapshots the weekly bank crown.
 * Everything is idempotent, so repeat calls are harmless.
 */
export const Route = createFileRoute("/api/public/hooks/settle-predict")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const predict = await import("@/lib/predict.server");
        const mini = await import("@/lib/mini.server");

        let synced = 0;
        for (const sport of predict.PREDICT_SPORTS) {
          synced += await predict.syncSlate(sport).catch(() => 0);
        }

        const settled = await predict.settleDue().catch(() => ({ locked: 0, graded: 0, voided: 0 }));
        const minis = await mini.gradeMiniRuns().catch(() => 0);
        await supabaseAdmin.rpc("expire_titles");

        // Crowns are snapshotted once per week, early Monday Eastern.
        const eastern = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
        if (eastern.getDay() === 1 && eastern.getHours() === 3) {
          await supabaseAdmin.rpc("snapshot_crowns");
        }

        return new Response(JSON.stringify({ ok: true, synced, ...settled, minis }), {
          headers: { "Content-Type": "application/json" },
        });
      },
    },
  },
});
