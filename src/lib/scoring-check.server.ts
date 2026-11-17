/**
 * Nightly: compare the featured (ESPN-linked) league's final weekly scores with
 * ESPN's. Saves the result to site_settings `scoring_check` (admin-only) and
 * pushes the admin when a week disagrees, once per week.
 */
import { compareTeamScores } from "./scoring-check";

export async function runScoringCheck() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
  const { data: setting } = await db.from("site_settings").select("value").eq("key", "featured_league_id").maybeSingle();
  const leagueId = ((setting?.value ?? {}) as { leagueId?: string }).leagueId ?? "f1d20746-4f05-4f58-b75b-8d45d309b832";
  const { currentWeek } = await import("./lineup.server");
  const { week } = await currentWeek();
  const checkWeek = week - 1;
  if (checkWeek < 1) return { skipped: "no finished week" };

  const { fetchEspnLeague } = await import("./espn.server");
  const league = await fetchEspnLeague();
  if (league.error) return { skipped: league.error };
  // Keep our scoring rules on ESPN's first, so every future score matches.
  const { syncEspnScoring } = await import("./espn-scoring.server");
  const scoringSync = await syncEspnScoring(leagueId, league).catch((e) => ({ changes: [] as string[], unsupported: [] as string[], kept: [] as string[], error: e instanceof Error ? e.message : String(e) }));
  // A rule changed: past weeks were scored with the old rule, so fix them to ESPN's.
  if (scoringSync.changes.length) {
    const { rescoreSeasonAgainstEspn } = await import("./espn-rescore.server");
    await rescoreSeasonAgainstEspn(leagueId).catch(() => null);
  }
  const { mapEspnTeams } = await import("./espn-import.server");
  const { map } = await mapEspnTeams(leagueId, league);
  const { data: teams } = await db.from("teams_v2").select("id, name").eq("league_id", leagueId);
  const nameOf = new Map(((teams ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));
  const teamOf = new Map([...map.entries()].map(([espnId, id]) => [espnId, { id, name: nameOf.get(id) ?? "Team" }]));

  const espnScores = league.matchups
    .filter((m) => m.week === checkWeek)
    .flatMap((m) => [{ espnTeamId: m.homeTeamId, score: m.homeScore }, ...(m.awayTeamId !== null ? [{ espnTeamId: m.awayTeamId, score: m.awayScore }] : [])]);
  const { data: rows } = await db.from("team_week_scores").select("team_id, actual").eq("league_id", leagueId).eq("week", checkWeek);
  const ours = new Map(((rows ?? []) as { team_id: string; actual: number }[]).map((r) => [r.team_id, Number(r.actual)]));
  const diffs = compareTeamScores(espnScores, ours, teamOf);

  const result = { week: checkWeek, checkedAt: new Date().toISOString(), compared: espnScores.length, diffs, scoringSync };
  await db.from("site_settings").upsert({ key: "scoring_check", value: result, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (diffs.length) {
    const { once, notify } = await import("./notify.server");
    if (await once(`scoring-check:${leagueId}:${checkWeek}`)) {
      const { data: admins } = await db.from("user_roles").select("user_id").eq("role", "admin");
      const top = diffs[0]!;
      await notify(((admins ?? []) as { user_id: string }[]).map((a) => a.user_id), "league_announcements", {
        title: `Week ${checkWeek} scores don't match ESPN`,
        body: `${diffs.length} team${diffs.length === 1 ? "" : "s"} off. Biggest: ${top.teamName} ${top.ours} here vs ${top.espn} on ESPN. Details on the Health page.`,
        path: "/admin/health",
      }).catch(() => null);
    }
  }
  return { week: checkWeek, mismatches: diffs.length };
}
