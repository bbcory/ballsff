import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function assertMember(supabase: any, leagueId: string, userId: string) {
  const { data } = await supabase.rpc("is_league_member", { _league_id: leagueId, _user_id: userId });
  if (!data) throw new Error("Not a member of this league");
}

export const getLore = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId) }))
  .handler(async ({ data, context }) => {
    await assertMember(context.supabase, data.leagueId, context.userId);
    // Dec 21, 2026 (Cory: ESPN league history "just won't load"): history doesn't use PFF data, so it no
    // longer goes stale on every PFF sync (durableLab did that), and any saved copy up to 60 days old is shown
    // at once while a new one builds after the reply. Before, the copy expired after 6 hours or at the
    // next PFF sync, and a big imported league (271 games, 9,000 roster rows) waited on a full build that
    // didn't finish, so the screen sat on "Digging through the archives…".
    const { durableFeed } = await import("./lab-cache.server");
    return durableFeed(`lore:v13:${data.leagueId}`, 10 * 60_000, 60 * 24 * 3600_000, async () => {
      const L = await import("./league-lore");
      const raw = await (await import("./league-lore.server")).gather(data.leagueId);
      const seasons = L.seasonsOf(raw.games);
      // Each deal is graded with chain credit (a flipped player counts his share
      // of what he was flipped for); `direct` is the plain started points.
      // Trade grading also sees this season's weekly points for traded players (no box-score import yet).
      const tradeRows = raw.tradeRows?.length ? [...raw.rows, ...raw.tradeRows] : raw.rows;
      const allStats = L.tradeStats(raw.trades, tradeRows);
      const chained = (t: (typeof raw.trades)[number]) => {
        const mine = allStats.assets.filter((x) => x.tradeId === t.id);
        const tot = (team: string) => Math.round(mine.filter((x) => x.to === team).reduce((s, x) => s + x.value, 0) * 10) / 10;
        return { value: { a: tot(t.teamA), b: tot(t.teamB) }, direct: L.tradeValue(t, tradeRows), flips: mine.filter((x) => x.flip).length };
      };
      const { draftJourneys } = await import("./draft-journey");
      const journeys = new Map(draftJourneys(raw.picks, raw.rows, raw.trades, raw.draftWeekly).map((j) => [j.key, j]));
      const attach = <P extends { season: number; overall: number }>(list: P[]) => list.map((p) => ({ ...p, journey: journeys.get(`${p.season}:${p.overall}`) ?? null }));
      const withJourney = (d: ReturnType<typeof L.draftGrades>) => ({ picks: attach(d.picks), steals: attach(d.steals), busts: attach(d.busts) });
      // A draft can finish before any game is final (startup draft): include its season.
      const draftOnly = [...new Set(raw.picks.map((p) => p.season))].filter((s) => !seasons.includes(s));
      const per = seasons.map((s) => ({
        season: s,
        standings: L.standings(raw.games, s),
        trophies: L.seasonTrophies(raw.games, s),
        noTrade: raw.trades.some((t) => t.season === s) && raw.boxSeasons.includes(s) ? L.noTradeRecords(raw.games, raw.rows, raw.trades, s) : [],
        draft: withJourney(L.draftGrades(raw.picks, raw.rows, s)),
        superlatives: L.superlatives(raw.games, raw.rows, raw.trades, raw.picks, s),
        weeks: L.recordBook(raw.games.filter((g) => g.season === s), 1),
      }));
      return {
        sport: raw.sport,
        draftOnly: draftOnly.map((s) => ({ season: s, draft: withJourney(L.draftGrades(raw.picks, raw.rows, s)) })),
        teams: raw.teams,
        games: raw.games,
        seasons: per,
        records: L.recordBook(raw.games, 25),
        careers: L.careers(raw.games),
        trades: raw.trades.map((t) => ({ ...t, ...chained(t) })).sort((a, b) => b.season - a.season || b.week - a.week || (b.at ?? "").localeCompare(a.at ?? "")),
        // All-time plus one per season (season stats leave out the player list — the all-time one has every trade's players).
        tradeStats: allStats,
        tradeStatsBySeason: Object.fromEntries([...new Set(raw.trades.map((t) => t.season))].map((yr) => { const { assets: _assets, ...rest } = L.tradeStats(raw.trades.filter((t) => t.season === yr), tradeRows); return [String(yr), rest]; })),
        allTime: L.superlatives(raw.games, raw.rows, raw.trades, raw.picks, "all"),
        goat: (await import("./goat-ladder")).goatLadder(raw.games, raw.rows, raw.trades, raw.picks),
        // New formula: what every league sees once the site switch is on (goat-formula.functions.ts), and the admin's
        // side-by-side before that. `v` = formula version, so a saved copy built with older rules is recognised.
        goatPreview: await (async () => {
          try {
            const [{ goatLadder }, v2] = await Promise.all([import("./goat-ladder"), import("./goat-ladder-v2")]);
            const rows = v2.goatLadder2({ games: raw.games, rows: raw.rows, trades: raw.trades, picks: raw.picks, tradeRows: raw.tradeRows });
            return { v: v2.GOAT2_VERSION as number, rows, compare: v2.goatCompare(goatLadder(raw.games, raw.rows, raw.trades, raw.picks), rows) };
          } catch {
            return null;
          }
        })(),
      };
    });
  });

export type Lore = Awaited<ReturnType<typeof getLore>>;

export const loreQuery = (leagueId: string | null) =>
  queryOptions({ queryKey: ["lore", leagueId], queryFn: () => getLore({ data: { leagueId: leagueId! } }), enabled: Boolean(leagueId), staleTime: 5 * 60_000 });

/** Full box score for one imported game: every player on both rosters. */
export const getLoreGame = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; gameId: string }) => ({ leagueId: String(d.leagueId), gameId: String(d.gameId) }))
  .handler(async ({ data, context }) => {
    await assertMember(context.supabase, data.leagueId, context.userId);
    const [season = NaN, week = NaN, home = NaN, away = NaN] = data.gameId.split("-").map(Number);
    if (![season, week, home, away].every(Number.isFinite)) throw new Error("Unknown game");
    const a = await db();
    const { all } = await import("./league-lore.server");
    const [rows, { data: game }, { data: hf }] = await Promise.all([
      all(() => a.from("league_history_rosters").select("espn_team_id, player_espn_id, player_name, position, slot, points, week, matchup_week").eq("league_id", data.leagueId).eq("season", season).or(`matchup_week.eq.${week},and(matchup_week.is.null,week.eq.${week})`).in("espn_team_id", [home, away]).order("id")),
      a.from("league_history_matchups").select("home_pts, away_pts, is_playoff").eq("league_id", data.leagueId).eq("season", season).eq("week", week).eq("home_espn_id", home).eq("away_espn_id", away).maybeSingle(),
      a.from("league_history_franchises").select("espn_team_id, team_name, owner_name").eq("league_id", data.leagueId).eq("season", season).in("espn_team_id", [home, away]),
    ]);
    if (!game) throw new Error("Game not found");
    const ORDER = ["PG", "SG", "SF", "PF", "C", "G", "F", "UTIL", "QB", "RB", "WR", "TE", "RB/WR", "WR/TE", "FLEX", "OP", "D/ST", "K", "BE", "IR"];
    const side = (id: number) => ({
      name: (hf ?? []).find((f: any) => f.espn_team_id === id)?.team_name ?? "Team",
      owner: (hf ?? []).find((f: any) => f.espn_team_id === id)?.owner_name ?? "",
      players: [...(rows ?? []).filter((r: any) => r.espn_team_id === id).reduce((m: Map<string, any>, r: any) => {
          const key = `${r.player_espn_id}:${r.slot}`;
          const old = m.get(key); m.set(key, { name: r.player_name, pos: r.position, slot: r.slot, pts: (old?.pts ?? 0) + Number(r.points) }); return m;
        }, new Map<string, any>()).values()]
        .sort((x: any, y: any) => ORDER.indexOf(x.slot) - ORDER.indexOf(y.slot) || y.pts - x.pts),
    });
    return { season, week, playoff: game.is_playoff, homePts: Number(game.home_pts), awayPts: Number(game.away_pts), home: side(home), away: side(away) };
  });
