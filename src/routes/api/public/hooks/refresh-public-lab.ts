import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/hooks/refresh-public-lab")({
  server: { handlers: { POST: async ({ request }) => {
    const { requireJobToken, runJob } = await import("@/lib/job-guard.server");
    const denied = await requireJobToken(request);
    if (denied) return denied;
    const result = await runJob("refresh-public-lab", 240_000, async () => {
      const { SCORING_PRESETS, DEFAULT_LAB_SCORING } = await import("@/lib/lab");
      const { buildPool } = await import("@/lib/lab.server");
      const { buildIntel } = await import("@/lib/lab-intel.server");
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const input = await request.json().catch(() => ({})) as { preset?: string };
      // One preset per invocation keeps outbound work bounded and slow rebuilds staggered.
      const minute = Math.floor(Date.now() / 60_000);
      const preset = SCORING_PRESETS.find((p) => p.key === input.preset) ?? SCORING_PRESETS[minute % SCORING_PRESETS.length];
      if (!preset) throw new Error("Unknown preset");
      const scoring = { ...DEFAULT_LAB_SCORING, ...preset.scoring };
      const pool = await buildPool(scoring);
      const intel = await buildIntel(scoring);
      const { error } = await supabaseAdmin.from("public_lab_snapshots").upsert({ preset: preset.key, pool: pool as never, intel: intel as never, built_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
      return { preset: preset.key, players: pool.players.length };
    });
    return Response.json(result);
  } } },
});