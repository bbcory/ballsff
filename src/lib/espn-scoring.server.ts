/**
 * Keeps the featured (ESPN-linked) league's scoring identical to ESPN's. Runs
 * in the nightly scoring check and from Admin → Health. Writes only when ESPN
 * and our rules differ.
 */
import type { EspnLeague } from "./espn.server";

export async function syncEspnScoring(leagueId: string, league?: EspnLeague) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const espn = league ?? await (await import("./espn.server")).fetchEspnLeague();
  if (espn.error) throw new Error(espn.error);
  if (!espn.scoringItems.length) throw new Error("ESPN didn't send this league's scoring rules.");
  const { data: row } = await supabaseAdmin.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
  const { normalizeSettings } = await import("./league-settings");
  const current = normalizeSettings({ scoring_json: row?.scoring_json }).scoring;
  const { scoringFromEspn } = await import("./espn-scoring");
  const { rules, changes, unsupported, kept } = scoringFromEspn(espn.scoringItems, current);
  if (changes.length) {
    const { error } = await supabaseAdmin.from("league_settings").update({ scoring_json: rules as never }).eq("league_id", leagueId);
    if (error) throw new Error(error.message);
  }
  return { changes, unsupported, kept };
}
