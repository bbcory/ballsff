/**
 * Weekly player rankings: a one-week board blended from
 *   - our own projection for the week (player_projections_app)
 *   - the market projection for the week (player_projections, Sleeper-fed)
 *   - matchup difficulty (defense-vs-position grade, 1 easy .. 10 hard), shown
 *     as a badge — both projections already price the matchup in, so it no
 *     longer moves the order
 *   - Sleeper's weekly position ranks (refreshed every week)
 * Built Tuesday morning and stored so the screen loads instantly.
 * Rest-of-season rankings (ranking_board_entries) are untouched.
 */

const POS = ["QB", "RB", "WR", "TE", "K", "DEF"] as const;
const DEPTH: Record<string, number> = { QB: 40, RB: 70, WR: 90, TE: 35, K: 32, DEF: 32 };

const norm = (p: string | null | undefined) => {
  const x = (p ?? "").toUpperCase();
  if (x === "DST" || x === "D/ST") return "DEF";
  if (x === "PK") return "K";
  return x;
};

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
  const [ours, market, { data: games }, grades] = await Promise.all([
    many<{ player_id: string; points_ppr: number }>("player_projections_app", "player_id, points_ppr"),
    many<{ player_id: string; proj_ppr: number }>("player_projections", "player_id, proj_ppr"),
    db.from("nfl_games").select("home_team, away_team").eq("season", season).eq("week", week),
    getGradeTable(season, undefined, week).catch(() => null),
  ]);

  const ourBy = new Map((ours.data ?? []).map((r) => [r.player_id, r]));
  const mktBy = new Map((market.data ?? []).map((r) => [r.player_id, Number(r.proj_ppr)]));
  const opp = new Map<string, { team: string; home: boolean }>();
  for (const g of games ?? []) {
    opp.set(g.home_team.toUpperCase(), { team: g.away_team.toUpperCase(), home: true });
    opp.set(g.away_team.toUpperCase(), { team: g.home_team.toUpperCase(), home: false });
  }
  // Sleeper's own position rank for this week, from its weekly projection.
  const espnBy = new Map<string, number>();
  for (const pos of POS) {
    players
      .filter((p) => norm(p.position) === pos && (mktBy.get(p.id) ?? 0) > 0)
      .sort((a, b) => (mktBy.get(b.id) ?? 0) - (mktBy.get(a.id) ?? 0))
      .forEach((p, i) => espnBy.set(p.id, i + 1));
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
    // Both projections already price the matchup (ours through the matchup and
    // style layers, Sleeper's in its own number). The grade is shown as a badge
    // only; scaling by it again counted the same defense two or three times.
    const adj = base;
    rows.push({
      player_id: p.id, position: pos, opponent: `${o.home ? "vs" : "@"} ${o.team}`, matchup_grade: grade,
      our_proj: our, market_proj: mkt,
      espn_pos_rank: espnBy.get(p.id) ?? null,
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

/** The week rankings should target: the current week until its last game ends, then the next one. */
export async function upcomingNflWeek() {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { currentWeek } = await import("./lineup.server");
  const state = await currentWeek();
  const { data: games } = await db.from("nfl_games").select("kickoff, status").eq("season", state.season).eq("week", state.week);
  const last = Math.max(0, ...(games ?? []).map((g: any) => new Date(g.kickoff).getTime()));
  // Finished = every game final (or the last kickoff is 8h gone, for stuck feeds).
  const allFinal = (games ?? []).length > 0 && (games ?? []).every((g: any) => g.status === "post");
  const done = last > 0 && Date.now() > last + 3 * 3600_000 && (allFinal || Date.now() > last + 8 * 3600_000);
  return { season: state.season, week: done ? state.week + 1 : state.week };
}

export async function readWeeklyRankings(leagueId?: string | null) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  // Never serve a finished week: build the upcoming week on demand if it's missing.
  const target = await upcomingNflWeek().catch(() => null);
  if (target) {
    const { count } = await db.from("weekly_player_rankings").select("player_id", { count: "exact", head: true }).eq("season", target.season).eq("week", target.week);
    if (!count) {
      const { runJob } = await import("./job-guard.server");
      await runJob("weekly-rankings", 5 * 60_000, () => buildWeeklyRankings(target.season, target.week)).catch(() => null);
    }
  }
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
  // Use the exact projection the league's matchup screen shows (same engine,
  // same league scoring), so a player's number is identical everywhere.
  const leagueProj = await leagueProjectionMap(latest.season, latest.week, ids, leagueId ?? null).catch(() => new Map<string, number>());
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
  for (const p of list) {
    const v = leagueProj.get(p.player_id);
    if (v != null && p.score !== 0) { p.score = Math.round(v * 10) / 10; p.our_proj = p.score; }
  }
  const doubtful = (p: { injury_status: string }) => doubt.test(p.injury_status.trim());
  // Rank strictly by that projection (it already accounts for the opponent).
  list.sort((a, b) => Number(doubtful(a)) - Number(doubtful(b)) || b.score - a.score || a.overall_rank - b.overall_rank);
  const posCount = new Map<string, number>();
  const players = list.map((p, i) => {
    const n = (posCount.get(p.position) ?? 0) + 1;
    posCount.set(p.position, n);
    return { ...p, overall_rank: i + 1, pos_rank: n };
  });
  return { season: latest.season, week: latest.week, publishedAt: latest.published_at, players };
}

/** Basketball: next 7 days of daily projections summed into a weekly board (G/F/C). */
export async function readNbaWeeklyRankings() {
  const { supabaseAdmin: conn } = await import("@/integrations/supabase/client.server");
  const { easternDayKey, shiftDate } = await import("./sports-config");
  const { dailyProjections, posGroup } = await import("./nba-projections.server");
  const start = easternDayKey();
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(start, i));
  const proj = await dailyProjections(conn as never, days);
  const agg = new Map<string, { fpts: number; games: number; opps: string[]; matchup: number[] }>();
  for (const [k, v] of proj) {
    const id = k.slice(k.indexOf("|") + 1);
    const a = agg.get(id) ?? { fpts: 0, games: 0, opps: [], matchup: [] };
    a.fpts += v.fpts; a.games += 1; a.opps.push(`${v.home ? "vs" : "@"} ${v.opp}`);
    if (v.factors?.matchup) a.matchup.push(Number(v.factors.matchup));
    agg.set(id, a);
  }
  const ids = [...agg.keys()];
  const info: any[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await conn.from("fantasy_players").select("id,full_name,team_code,positions,headshot_url,injury_status").in("id", ids.slice(i, i + 300));
    info.push(...(data ?? []));
  }
  const out = /^(out|ir|injured reserve|sus)/i;
  const doubt = /^doubt/i;
  const rows = info
    .filter((p) => !out.test((p.injury_status ?? "").trim()))
    .map((p) => {
      const a = agg.get(p.id)!;
      const m = a.matchup.length ? a.matchup.reduce((x, y) => x + y, 0) / a.matchup.length : null;
      const grade = m == null ? null : Math.max(1, Math.min(10, Math.round(5.5 - (m - 1) * 45)));
      const isDoubt = doubt.test((p.injury_status ?? "").trim());
      const score = isDoubt ? 0 : Math.round(a.fpts * 10) / 10;
      return {
        player_id: p.id as string, position: posGroup(p.positions), pos_rank: 0, overall_rank: 0, score,
        opponent: `${a.games} game${a.games === 1 ? "" : "s"}${a.opps.length ? ` · ${a.opps.slice(0, 4).join(", ")}` : ""}`,
        matchup_grade: grade, espn_pos_rank: null as number | null, our_proj: score, market_proj: null as number | null,
        games: a.games, full_name: p.full_name ?? "", nfl_team: p.team_code ?? "", headshot_url: p.headshot_url ?? null, injury_status: p.injury_status ?? "",
      };
    })
    .sort((a, b) => b.score - a.score);
  const n = new Map<string, number>();
  rows.forEach((r, i) => { r.overall_rank = i + 1; const c = (n.get(r.position) ?? 0) + 1; n.set(r.position, c); r.pos_rank = c; });
  return { season: null, week: null, publishedAt: new Date().toISOString(), startDay: start, endDay: days[6], players: rows.filter((r) => r.pos_rank <= 60) };
}

/** Same projection path as league matchups: our engine scored with the league's rules, feed as fallback. */
export async function leagueProjectionMap(season: number, week: number, ids: string[], leagueId: string | null) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { appProjections, leagueUsesAppProjections } = await import("./projection.server");
  const { scoreProjection } = await import("./scoring");
  const { DEFAULT_SCORING } = await import("./league-settings");
  let scoring = { ...DEFAULT_SCORING };
  if (leagueId) {
    const { data } = await db.from("league_settings").select("scoring_json").eq("league_id", leagueId).maybeSingle();
    scoring = { ...DEFAULT_SCORING, ...((data?.scoring_json ?? {}) as object) };
  }
  const map = new Map<string, number>();
  if (!ids.length) return map;
  // Large pools overflow the request URL for `.in(...)` filters; score in chunks.
  if (ids.length > 200) {
    for (let i = 0; i < ids.length; i += 200) {
      const part = await leagueProjectionMap(season, week, ids.slice(i, i + 200), leagueId);
      for (const [k, v] of part) map.set(k, v);
    }
    return map;
  }
  const useApp = await leagueUsesAppProjections(leagueId).catch(() => true);
  // Our numbers are retried once and never swapped for the feed's when the read fails (Dec 12, 2026
  // audit): a failed read used to turn every player into the outside feed's number without a word.
  const app = useApp ? await appProjections(season, week, scoring, ids).catch(() => appProjections(season, week, scoring, ids)) : new Map();
  const [{ data: feed }, { data: meta }] = await Promise.all([
    db.from("player_projections").select("player_id, stats_json").eq("season", season).eq("week", week).in("player_id", ids),
    db.from("nfl_players").select("id, position, injury_status, nfl_team").in("id", ids),
  ]);
  const { notPlaying } = await import("./injury-status");
  const { isUnsigned } = await import("./projection-selection");
  const metaBy = new Map((meta ?? []).map((m) => [m.id, m]));
  const feedBy = new Map((feed ?? []).map((r) => [r.player_id, r.stats_json]));
  for (const id of ids) {
    const m = metaBy.get(id);
    // The same rule as My Team (projection-selection selectWeeklyProjection), minus its recent-form
    // guess: not playing or unsigned = nothing; our number when the model has a row for him (even a
    // zero: that is an answer); the feed only for players our model doesn't cover. Before, a player
    // ruled out or a backup we had at zero showed the feed's number in the player list and to the Big Baller.
    if (m && (notPlaying(m.injury_status as string | null) || isUnsigned(m.nfl_team as string | null))) continue;
    const a = app.get(id)?.points ?? 0;
    const v = a > 0 ? a : app.has(id) ? 0 : scoreProjection((feedBy.get(id) ?? {}) as never, (m?.position as string) ?? "", scoring);
    if (v > 0) map.set(id, v);
  }
  return map;
}
