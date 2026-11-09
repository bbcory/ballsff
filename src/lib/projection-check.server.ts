/**
 * Nightly: do My Team and the Lab/Players list show the same projection for the
 * same player, league and week? Compares every rostered, not-yet-played player in
 * the featured league (and up to 4 other active NFL leagues). Saves site_settings
 * `projection_check` (admin-only) and pushes the admin once per week on gaps.
 */
export async function runProjectionCheck() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
  const wr = await import("./weekly-rankings.server");
  const target = await wr.upcomingNflWeek().catch(() => null);
  if (!target) return { skipped: "no week" };
  const { data: setting } = await db.from("site_settings").select("value").eq("key", "featured_league_id").maybeSingle();
  const featured = ((setting?.value ?? {}) as { leagueId?: string }).leagueId ?? "f1d20746-4f05-4f58-b75b-8d45d309b832";
  const { data: others } = await db.from("leagues").select("id, sport, status, is_test_league").eq("status", "in_season").limit(40);
  const ids = [featured, ...((others ?? []) as { id: string; sport: string | null; is_test_league: boolean }[]).filter((l) => (!l.sport || l.sport === "nfl") && !l.is_test_league && l.id !== featured).slice(0, 4).map((l) => l.id)];
  const { rosterWithPoints } = await import("./lineup.server");
  const diffs: { leagueId: string; player: string; myTeam: number; lab: number }[] = [];
  let compared = 0;
  for (const leagueId of ids) {
    const { data: teams } = await db.from("teams_v2").select("id").eq("league_id", leagueId);
    const teamIds = ((teams ?? []) as { id: string }[]).map((t) => t.id);
    if (!teamIds.length) continue;
    const roster = await rosterWithPoints(leagueId, teamIds, target.season, target.week).catch(() => null);
    if (!roster) continue;
    const players = [...roster.values()].flat().filter((p) => p.gameStatus === "pre");
    const lab = await wr.leagueProjectionMap(target.season, target.week, players.map((p) => p.id), leagueId).catch(() => new Map<string, number>());
    for (const p of players) {
      const l = lab.get(p.id);
      if (l === undefined) continue;
      compared++;
      if (Math.abs(l - p.projected) > 0.5) diffs.push({ leagueId, player: p.name, myTeam: Math.round(p.projected * 10) / 10, lab: Math.round(l * 10) / 10 });
    }
  }
  const result = { season: target.season, week: target.week, checkedAt: new Date().toISOString(), compared, diffs: diffs.sort((a, b) => Math.abs(b.myTeam - b.lab) - Math.abs(a.myTeam - a.lab)).slice(0, 40), total: diffs.length };
  await db.from("site_settings").upsert({ key: "projection_check", value: result, updated_at: new Date().toISOString() }, { onConflict: "key" });
  // Small gaps on a couple of players happen when a status changes between reads; only flag real drift.
  if (diffs.length >= 5 && diffs.length / Math.max(1, compared) >= 0.05) {
    const { once, notify } = await import("./notify.server");
    if (await once(`projection-check:${target.season}:${target.week}`)) {
      const { data: admins } = await db.from("user_roles").select("user_id").eq("role", "admin");
      const top = diffs[0]!;
      await notify(((admins ?? []) as { user_id: string }[]).map((a) => a.user_id), "league_announcements", {
        title: "Projections don't match between My Team and the Lab",
        body: `${diffs.length} of ${compared} players differ in Week ${target.week} (e.g. ${top.player}: ${top.myTeam} vs ${top.lab}).`,
        path: "/admin/health",
      });
    }
  }
  return { compared, mismatches: diffs.length };
}
