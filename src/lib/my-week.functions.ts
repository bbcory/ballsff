import { pagedQuery } from "@/lib/paged-read";
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { CardsWeek, FantasyWeekLine, PointsWeek, TeamResult } from "@/lib/my-week";

/**
 * My Week: your personal recap of the last finished Tuesday–Monday week across
 * every league and sport — fantasy results, your real teams, BB Points and
 * level, cards pulled and games you went to. League-wide recaps stay on /recap.
 */
export interface MyWeek {
  window: { start: string; end: string; label: string };
  fantasyWeek: number | null;
  headline: string;
  fantasy: FantasyWeekLine[];
  teams: TeamResult[];
  points: PointsWeek;
  level: { level: number; tier: string; progress: number };
  bestStreak: number;
  challengesDone: number;
  cards: CardsWeek & { bestCard: { name: string; headline: string; finish: string; serial: number | null; printRun: number | null } | null };
  stubs: Array<{ id: string; title: string; date: string; sport: string }>;
}

/** Built at most once per user per week per server instance; the inputs are all past. */
const MEMO = new Map<string, { at: number; value: MyWeek }>();
const MEMO_MS = 10 * 60_000;

export const getMyWeek = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyWeek> => {
    const userId = context.userId;
    const mw = await import("@/lib/my-week");
    const window = mw.lastWeekWindow();
    const memoKey = `${userId}:${window.start}`;
    const hit = MEMO.get(memoKey);
    if (hit && Date.now() - hit.at < MEMO_MS) return hit.value;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { isSportKey, isEventSport } = await import("@/lib/sports-config");
    const { toGame } = await import("@/lib/sports-scores.server");
    const db = supabaseAdmin as any;
    const from = mw.easternMidnightUtc(window.start);
    const to = mw.easternMidnightUtc(mw.addDateDays(window.end, 1));

    const [prefsR, ledgerR, opensR, stubsR] = await Promise.all([
      context.supabase.from("user_sport_prefs").select("favorite_teams").eq("user_id", userId).maybeSingle(),
      pagedQuery(db.from("predict_ledger").select("amount, ref_type").eq("user_id", userId).gte("created_at", from).lt("created_at", to), 5000),
      db.from("pack_opens").select("results").eq("user_id", userId).gte("created_at", from).lt("created_at", to).limit(1000),
      db.from("attendance").select("*").eq("user_id", userId).gte("game_date", window.start).lte("game_date", window.end).order("game_date"),
    ]);

    // Your real teams' finished games in the window.
    const favorites = ((prefsR.data?.favorite_teams ?? {}) as Record<string, string[]>);
    const favSports = Object.keys(favorites).filter((s) => isSportKey(s) && !isEventSport(s) && (favorites[s]?.length ?? 0) > 0);
    const { data: gameRows } = favSports.length
      ? await pagedQuery(db.from("sport_games").select("*").in("sport", favSports).gte("game_date", window.start).lte("game_date", window.end).eq("status", "post"), 2000)
      : { data: [] };
    const teams = mw.favoriteResults(((gameRows ?? []) as Record<string, unknown>[]).map((r) => toGame(r)), favorites);

    // BB Points, level, streak and challenges finished this week.
    const ledger = (ledgerR.data ?? []) as Array<{ amount: number; ref_type: string }>;
    const points = mw.summarizePoints(ledger);
    const challengesDone = ledger.filter((r) => r.ref_type === "points_challenge" && r.amount > 0).length;
    const ps = await import("@/lib/points.server");
    const [lvl, progress] = await Promise.all([
      ps.levelInfoFor(db, userId).catch(() => null),
      ps.getProgress(db, userId).catch(() => null),
    ]);

    // Cards: packs opened and the best pull, named from its print.
    const cards = mw.summarizePacks((opensR.data ?? []) as Array<{ results: unknown }>);
    let bestCard: MyWeek["cards"]["bestCard"] = null;
    if (cards.best?.print_id) {
      const { data: print } = await db.from("set_prints").select("athlete_name, headline").eq("id", cards.best.print_id).maybeSingle();
      if (print) {
        bestCard = {
          name: String(print.athlete_name ?? ""),
          headline: String(print.headline ?? ""),
          finish: cards.best.finish,
          serial: cards.best.serial ?? null,
          printRun: cards.best.print_run ?? null,
        };
      }
    }

    // Stubs: games and events you checked in to.
    const { stubTitle } = await import("@/lib/stubs");
    const stubs = ((stubsR.data ?? []) as Array<Record<string, any>>).map((s) => ({
      id: String(s["id"]),
      title: stubTitle(s as never),
      date: String(s["game_date"]),
      sport: String(s["sport"]),
    }));

    // Fantasy: last week's result in each season-long league (daily-sport weeks run on their own calendar).
    const fantasy: FantasyWeekLine[] = [];
    let fantasyWeek: number | null = null;
    try {
      const { listUserLeagues } = await import("@/lib/engine.server");
      const { isDailySport } = await import("@/lib/fantasy-sports");
      const lineup = await import("@/lib/lineup.server");
      const now = await lineup.currentWeek();
      const week = now.week - 1;
      if (week >= 1) {
        fantasyWeek = week;
        const leagues = (await listUserLeagues(userId)).filter((l) => !l.isTest && l.myTeamId && !isDailySport(l.sport)).slice(0, 8);
        const lines = await Promise.all(leagues.map(async (l) => {
          try {
            const m = await lineup.getMyMatchup(l.id, userId, week);
            const game = m.game;
            if (!game || m.week !== week) return null;
            const mineHome = game.home.id === l.myTeamId;
            const me = mineHome ? game.home : game.away;
            const them = mineHome ? game.away : game.home;
            const [tw, st] = await Promise.all([
              lineup.getTeamWeek(l.id, me.id, week).catch(() => null),
              lineup.getStandings(l.id).catch(() => null),
            ]);
            const margin = me.actual - them.actual;
            const notes = mw.lineupNotes((tw?.slots ?? []) as never, margin);
            const row = st?.standings.find((s) => s.id === me.id);
            const line: FantasyWeekLine = {
              leagueId: l.id,
              league: l.name,
              week,
              teamName: me.name,
              opponent: them.name,
              us: Math.round(me.actual * 10) / 10,
              them: Math.round(them.actual * 10) / 10,
              projected: Math.round(me.projected * 10) / 10,
              result: margin > 0 ? "W" : margin < 0 ? "L" : "T",
              record: row ? `${row.wins}–${row.losses}${row.ties ? `–${row.ties}` : ""}` : "",
              seed: row?.seed ?? null,
              teams: st?.standings.length ?? 0,
              ...notes,
            };
            return line;
          } catch (e) {
            console.error("[my-week] league", l.id, e);
            return null;
          }
        }));
        for (const line of lines) if (line) fantasy.push(line);
      }
    } catch (e) {
      console.error("[my-week] fantasy", e);
    }

    const value: MyWeek = {
      window: { ...window, label: mw.windowLabel(window) },
      fantasyWeek,
      headline: mw.weekHeadline({ fantasy, teams, points: points.earned, best: cards.best, stubs: stubs.length }),
      fantasy,
      teams,
      points,
      level: { level: lvl?.level ?? 1, tier: String(lvl?.tier ?? ""), progress: lvl?.progress ?? 0 },
      bestStreak: progress?.best_streak ?? 0,
      challengesDone,
      cards: { ...cards, bestCard },
      stubs,
    };
    MEMO.set(memoKey, { at: Date.now(), value });
    if (MEMO.size > 2000) MEMO.delete(MEMO.keys().next().value!);
    return value;
  });

export const myWeekQuery = queryOptions({
  queryKey: ["my-week"],
  queryFn: () => getMyWeek(),
  staleTime: 5 * 60_000,
});
