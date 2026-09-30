/**
 * Weekly player rankings: a one-week board blended from
 *   - our own projection for the week (player_projections_app)
 *   - the market projection for the week (player_projections, Sleeper-fed)
 *   - matchup difficulty (defense-vs-position grade, 1 easy .. 10 hard)
 *   - ESPN's expert position ranks
 * Built Tuesday morning and stored so the screen loads instantly.
 * Rest-of-season rankings (ranking_board_entries) are untouched.
 */
import { fetchEspnPlayerCatalog } from "./espn-players.server";

const POS = ["QB", "RB", "WR", "TE", "K", "DEF"] as const;
const DEPTH: Record<string, number> = { QB: 40, RB: 70, WR: 90, TE: 35, K: 32, DEF: 32 };

const norm = (p: string | null | undefined) => {
  const x = (p ?? "").toUpperCase();
  if (x === "DST" || x === "D/ST") return "DEF";
  if (x === "PK") return "K";
  return x;
};
const nameKey = (name: string, pos: string) =>
  `${name.toLowerCase().replace(/jr\.?|sr\.?|iii|ii|iv/g, "").replace(/[^a-z]/g, "")}|${pos}`;

export async function buildWeeklyRankings(season: number, week: number) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { getGradeTable } = await import("./matchup-grade.server");

  const players = (
    await Promise.all(
      POS.map(async (pos) => {
        const { data } = await db
          .from("nfl_players")
          .select("id, full_name, position, nfl_team")
          .eq("is_fantasy", true)
          .eq("is_active", true)
          .eq("position", pos)
          .order("proj_ppr", { ascending: false, nullsFirst: false })
          .limit(DEPTH[pos]! * 3);
        return data ?? [];
      }),
    )
  ).flat();
  const ids = players.map((p) => p.id);

  const chunks: string[][] = [];
  for (let i = 0; i < ids.length; i += 150) chunks.push(ids.slice(i, i + 150));
  const many = async <T,>(table: string, cols: string): Promise<{ data: T[] }> => ({
    data: (
      await Promise.all(
        chunks.map((c) => (db as any).from(table).select(cols).eq("season", season).eq("week", week).in("player_id", c)),
      )
    ).flatMap((r: any) => r.data ?? []),
  });
  const [ours, market, { data: games }, grades, espn] = await Promise.all([
    many<{ player_id: string; points_ppr: number }>("player_projections_app", "player_id, points_ppr"),
    many<{ player_id: string; proj_ppr: number }>("player_projections", "player_id, proj_ppr"),
    db.from("nfl_games").select("home_team, away_team").eq("season", season).eq("week", week),
    getGradeTable(season, undefined, week).catch(() => null),
    fetchEspnPlayerCatalog(week).catch(() => null),
  ]);

  const ourBy = new Map((ours.data ?? []).map((r) => [r.player_id, r]));
  const mktBy = new Map((market.data ?? []).map((r) => [r.player_id, Number(r.proj_ppr)]));
  const opp = new Map<string, { team: string; home: boolean }>();
  for (const g of games ?? []) {
    opp.set(g.home_team.toUpperCase(), { team: g.away_team.toUpperCase(), home: true });
    opp.set(g.away_team.toUpperCase(), { team: g.home_team.toUpperCase(), home: false });
  }
  const espnBy = new Map<string, number>();
  for (const e of espn?.players ?? []) {
    const pos = norm(e.position);
    const k = pos === "DEF" ? `def|${(e.proTeam ?? "").toUpperCase()}` : nameKey(e.name, pos);
    if (e.posRank > 0 && !espnBy.has(k)) espnBy.set(k, e.posRank);
  }

  type Row = {
    player_id: string; position: string; opponent: string; matchup_grade: number | null;
    our_proj: number | null; market_proj: number | null; espn_pos_rank: number | null;
    adj: number; score: number; pos_rank: number;
  };
  const rows: Row[] = [];
  for (const p of players) {
    const pos = norm(p.position);
    const team = (p.nfl_team ?? "").toUpperCase();
    const o = opp.get(team);
    if (!o) continue; // bye week or free agent
    const our = ourBy.get(p.id)?.points_ppr ?? null;
    const mkt = mktBy.get(p.id) ?? null;
    const base = our != null && mkt != null ? our * 0.6 + mkt * 0.4 : (our ?? mkt);
    if (base == null || base <= 0) continue;
    const grade = grades?.grade(o.team, pos, !o.home) ?? null;
    // Easy matchup (1) lifts up to ~+11%, brutal one (10) trims up to ~-11%.
    const adj = base * (grade == null ? 1 : 1 + (5.5 - grade) * 0.025);
    rows.push({
      player_id: p.id, position: pos, opponent: `${o.home ? "vs" : "@"} ${o.team}`, matchup_grade: grade,
      our_proj: our, market_proj: mkt,
      espn_pos_rank: espnBy.get(pos === "DEF" ? `def|${team}` : nameKey(p.full_name, pos)) ?? null,
      adj, score: 0, pos_rank: 0,
    });
  }

  for (const pos of POS) {
    const group = rows.filter((r) => r.position === pos).sort((a, b) => b.adj - a.adj);
    group.forEach((r, i) => {
      const projRank = i + 1;
      r.score = r.espn_pos_rank ? projRank * 0.7 + r.espn_pos_rank * 0.3 : projRank;
    });
    group.sort((a, b) => a.score - b.score || b.adj - a.adj).forEach((r, i) => (r.pos_rank = i + 1));
  }
  const kept = rows.filter((r) => r.pos_rank <= DEPTH[r.position]!);
  kept.sort((a, b) => b.adj - a.adj);
  const published_at = new Date().toISOString();
  const out = kept.map((r, i) => ({
    season, week, player_id: r.player_id, position: r.position, pos_rank: r.pos_rank, overall_rank: i + 1,
    score: Math.round(r.adj * 10) / 10, our_proj: r.our_proj, market_proj: r.market_proj,
    espn_pos_rank: r.espn_pos_rank, opponent: r.opponent, matchup_grade: r.matchup_grade, published_at,
  }));

  if (out.length === 0) return { saved: 0, players: players.length, ours: ours.data.length, market: market.data.length, games: games?.length ?? 0, rows: rows.length };
  await db.from("weekly_player_rankings").delete().eq("season", season).eq("week", week);
  const { error } = await db.from("weekly_player_rankings").insert(out);
  if (error) throw new Error(error.message);
  return { saved: out.length };
}

export async function readWeeklyRankings() {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: latest } = await db
    .from("weekly_player_rankings")
    .select("season, week, published_at")
    .order("season", { ascending: false })
    .order("week", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!latest) return { season: null, week: null, publishedAt: null, players: [] };
  const { data: ranked, error } = await db
    .from("weekly_player_rankings")
    .select("player_id, position, pos_rank, overall_rank, score, opponent, matchup_grade, espn_pos_rank, our_proj, market_proj")
    .eq("season", latest.season)
    .eq("week", latest.week)
    .order("overall_rank");
  if (error) throw new Error(error.message);
  const ids = (ranked ?? []).map((row) => row.player_id);
  const { data: playerRows, error: playerError } = ids.length > 0
    ? await db.from("nfl_players").select("id, full_name, nfl_team, headshot_url, injury_status").in("id", ids)
    : { data: [], error: null };
  if (playerError) throw new Error(playerError.message);
  const playerById = new Map((playerRows ?? []).map((player) => [player.id, player]));
  const out = /^(out|ir|injured reserve|pup|sus|nfi)/i;
  const doubt = /^doubt/i;
  const list = (ranked ?? []).map((r) => {
      const player = playerById.get(r.player_id);
      return ({
      player_id: r.player_id as string,
      position: r.position as string,
      pos_rank: r.pos_rank as number,
      overall_rank: r.overall_rank as number,
      score: Number(r.score),
      opponent: r.opponent as string,
      matchup_grade: r.matchup_grade as number | null,
      espn_pos_rank: (r.espn_pos_rank as number | null) ?? null,
      our_proj: r.our_proj == null ? null : Number(r.our_proj),
      market_proj: r.market_proj == null ? null : Number(r.market_proj),
      full_name: player?.full_name ?? "",
      nfl_team: player?.nfl_team ?? "",
      headshot_url: player?.headshot_url ?? null,
      injury_status: player?.injury_status ?? "",
    }); })
    // Out players never appear; doubtful players project to 0 and sink to the bottom.
    .filter((p) => !out.test(p.injury_status.trim()))
    .map((p) => (doubt.test(p.injury_status.trim()) ? { ...p, score: 0, our_proj: 0, market_proj: 0 } : p));
  const doubtful = (p: { injury_status: string }) => doubt.test(p.injury_status.trim());
  list.sort((a, b) => Number(doubtful(a)) - Number(doubtful(b)) || a.overall_rank - b.overall_rank);
  const posCount = new Map<string, number>();
  const players = list.map((p, i) => {
    const n = (posCount.get(p.position) ?? 0) + 1;
    posCount.set(p.position, n);
    return { ...p, overall_rank: i + 1, pos_rank: n };
  });
  return { season: latest.season, week: latest.week, publishedAt: latest.published_at, players };
}
