import { SCORING_PRESETS, DEFAULT_LAB_SCORING } from "./lab";

/** Called by existing slow maintenance, not by anonymous visitor requests. */
export async function refreshPublicLab(presetKey?: string) {
  const { buildPool } = await import("./lab.server");
  const { buildIntel } = await import("./lab-intel.server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const results: Array<{ preset: string; players?: number; error?: string }> = [];
  const { data: snapshots } = await supabaseAdmin.from("public_lab_snapshots").select("preset,built_at");
  const ages = new Map((snapshots ?? []).map((s) => [s.preset, new Date(s.built_at).getTime()]));
  const selected = presetKey ? SCORING_PRESETS.filter((p) => p.key === presetKey) : [...SCORING_PRESETS].sort((a,b) => (ages.get(a.key) ?? 0) - (ages.get(b.key) ?? 0)).slice(0,1);
  // One oldest preset per existing maintenance pass; never multiply visitor work.
  for (const preset of selected) {
    try {
      const scoring = { ...DEFAULT_LAB_SCORING, ...preset.scoring };
      const pool = await buildPool(scoring);
      const intel = await buildIntel(scoring, { fresh: true });
      const { error } = await supabaseAdmin.from("public_lab_snapshots").upsert({ preset: preset.key, pool: pool as never, intel: intel as never, built_at: new Date().toISOString() });
      if (error) throw error;
      results.push({ preset: preset.key, players: pool.players.length });
    } catch { results.push({ preset: preset.key, error: "Refresh failed; previous snapshot preserved" }); }
  }
  return results;
}