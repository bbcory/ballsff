/**
 * Public league page (Dec 11, 2026): a read-only page anyone with the link can open without an
 * account, when the league's commissioner turns it on. The switch lives in lab_cache
 * "public-page:<league>". What it shows, and nothing else: the league name and format, team names
 * and logos, records and points, and this week's matchups with scores. Never manager names,
 * emails, chat, trades, rosters, waiver bids or settings. Football leagues. The page itself is
 * saved five minutes so a shared link can't hammer the scoreboard.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = { from: (t: string) => any };
async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as Db;
}
const keyOf = (leagueId: string) => `public-page:${leagueId}`;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function publicPageOn(leagueId: string): Promise<boolean> {
  if (!UUID.test(leagueId)) return false;
  const db = await admin();
  const { data } = await db.from("lab_cache").select("payload").eq("key", keyOf(leagueId)).maybeSingle();
  return Boolean((data?.payload as { on?: boolean } | null)?.on);
}

export async function setPublicPage(leagueId: string, on: boolean) {
  const db = await admin();
  await db.from("lab_cache").upsert({ key: keyOf(leagueId), payload: { on }, built_at: new Date().toISOString() }, { onConflict: "key" });
  return { on };
}

export async function publicLeaguePage(leagueId: string) {
  if (!(await publicPageOn(leagueId))) return null;
  const { durableFeed } = await import("./lab-cache.server");
  return durableFeed(`public-page-view:v1:${leagueId}`, 5 * 60_000, 60 * 60_000, async () => {
    const db = await admin();
    const lineup = await import("./lineup.server");
    const [{ data: lg }, st, now] = await Promise.all([
      db.from("leagues").select("name, sport, league_format, season_year").eq("id", leagueId).maybeSingle(),
      lineup.getStandings(leagueId),
      lineup.leagueNow(leagueId),
    ]);
    if (!lg || (lg.sport && lg.sport !== "nfl")) return null;
    const board = await lineup.getScoreboard(leagueId, now.week).catch(() => null);
    return {
      name: String(lg.name ?? "League"),
      format: String(lg.league_format ?? "redraft"),
      season: Number(lg.season_year) || now.season,
      week: now.week,
      field: st.field,
      standings: st.standings.map((t) => ({ id: t.id, name: t.name, logo: t.logo_url ?? null, wins: t.wins, losses: t.losses, ties: t.ties, pointsFor: t.pointsFor, wildcard: Boolean(t.wildcard) })),
      games: (board?.games ?? []).map((g) => ({
        id: g.id, playoff: Boolean(g.isPlayoff),
        home: { id: g.home.id, name: g.home.name, points: Number(g.home.actual ?? 0) },
        away: { id: g.away.id, name: g.away.name, points: Number(g.away.actual ?? 0) },
      })),
      live: Boolean(board?.live),
    };
  });
}
