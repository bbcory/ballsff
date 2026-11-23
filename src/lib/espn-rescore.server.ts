/**
 * Fix the featured (ESPN-linked) league's season scores after a scoring rule was wrong:
 * 1. copy ESPN's scoring rules, 2. compare every finished week with ESPN,
 * 3. re-score the weeks that differ from the saved lineups and stats (final weeks are
 * unlocked for the re-score and locked again), 4. compare again and report.
 * Runs from Admin → Health and after the nightly check changes a rule.
 */
import { compareTeamScores, type ScoreDiff } from "./scoring-check";

export interface WeekCheck { week: number; before: number; after: number; diffs: ScoreDiff[]; rescored: boolean }

export async function rescoreSeasonAgainstEspn(leagueId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
  const { fetchEspnLeague } = await import("./espn.server");
  const league = await fetchEspnLeague();
  if (league.error) throw new Error(league.error);
  const { syncEspnScoring } = await import("./espn-scoring.server");
  const scoring = await syncEspnScoring(leagueId, league);

  const { mapEspnTeams } = await import("./espn-import.server");
  const { map } = await mapEspnTeams(leagueId, league);
  const { data: teams } = await db.from("teams_v2").select("id, name").eq("league_id", leagueId);
  const nameOf = new Map(((teams ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));
  const teamOf = new Map([...map.entries()].map(([espnId, id]) => [espnId, { id, name: nameOf.get(id) ?? "Team" }]));
  const { currentWeek, snapshotWeekScores } = await import("./lineup.server");
  const { week: now } = await currentWeek();

  const espnFor = (w: number) => league.matchups.filter((m) => m.week === w)
    .flatMap((m) => [{ espnTeamId: m.homeTeamId, score: m.homeScore }, ...(m.awayTeamId !== null ? [{ espnTeamId: m.awayTeamId, score: m.awayScore }] : [])]);
  const ours = async (w: number) => {
    const { data } = await db.from("team_week_scores").select("team_id, actual, is_final").eq("league_id", leagueId).eq("week", w);
    return (data ?? []) as { team_id: string; actual: number; is_final: boolean }[];
  };

  const weeks: WeekCheck[] = [];
  for (let w = 1; w < now; w++) {
    const espn = espnFor(w);
    if (!espn.length) continue;
    const rows = await ours(w);
    const before = compareTeamScores(espn, new Map(rows.map((r) => [r.team_id, Number(r.actual)])), teamOf);
    if (!before.length && rows.length) { weeks.push({ week: w, before: 0, after: 0, diffs: [], rescored: false }); continue; }
    // Unlock, re-score from saved lineups with the corrected rules, lock again.
    const wasFinal = rows.length > 0 && rows.every((r) => r.is_final);
    if (wasFinal) await db.from("team_week_scores").update({ is_final: false }).eq("league_id", leagueId).eq("week", w);
    try { await snapshotWeekScores(leagueId, w); }
    finally { if (wasFinal) await db.from("team_week_scores").update({ is_final: true, updated_at: new Date().toISOString() }).eq("league_id", leagueId).eq("week", w); }
    const after = compareTeamScores(espn, new Map((await ours(w)).map((r) => [r.team_id, Number(r.actual)])), teamOf);
    weeks.push({ week: w, before: before.length, after: after.length, diffs: after, rescored: true });
  }
  // The week in progress: refresh its saved totals with the new rules (not final).
  await snapshotWeekScores(leagueId, now).catch(() => null);
  // Standings and anything cached off the old scores.
  await db.from("lab_cache").delete().like("key", `board:v1:${leagueId}:%`).then(() => null, () => null);
  // Shared fantasy screen copies (fantasy-copy.server.ts) built from the old scores.
  await (db as any).from("fantasy_copies").delete().eq("league_id", leagueId).then(() => null, () => null);
  try { const { forgetPlayerPool } = await import("./engine.server"); forgetPlayerPool(leagueId); } catch { /* cache only */ }

  const result = { checkedAt: new Date().toISOString(), scoring, weeks };
  await db.from("site_settings").upsert({ key: "scoring_rescore", value: result, updated_at: new Date().toISOString() }, { onConflict: "key" });
  return result;
}
