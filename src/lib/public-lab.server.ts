import { SCORING_PRESETS, DEFAULT_LAB_SCORING } from "./lab";

/** Called by existing slow maintenance, not by anonymous visitor requests. */
export async function refreshPublicLab(presetKey?: string) {
  const { buildPool } = await import("./lab.server");
  const { buildIntel } = await import("./lab-intel.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const results: Array<{ preset: string; players?: number; error?: string }> = [];
  for (const preset of SCORING_PRESETS.filter((p) => !presetKey || p.key === presetKey)) {
    try {
      const scoring = { ...DEFAULT_LAB_SCORING, ...preset.scoring };
      const pool = await buildPool(scoring);
      const intel = await buildIntel(scoring);
      const { error } = await supabaseAdmin.from("public_lab_snapshots").upsert({ preset: preset.key, pool: pool as never, intel: intel as never, built_at: new Date().toISOString() });
      if (error) throw error;
      results.push({ preset: preset.key, players: pool.players.length });
    } catch { results.push({ preset: preset.key, error: "Refresh failed; previous snapshot preserved" }); }
  }
  return results;
}