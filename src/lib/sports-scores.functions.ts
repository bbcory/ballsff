import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isSportKey, type SportKey } from "@/lib/sports-config";
import { normalizeCompetition } from "@/lib/college-divisions";

/** Public Live Scores endpoints. Everything here works signed out. */

/** Full schedule reads are heavier; live score/clock uses the league's own feed in between. */
const FULL_SYNC_MS = 20_000;
const STALE_IDLE_MS = 120_000;

function clean(input: { sport?: string; date?: string; competition?: string }) {
  const sport = (isSportKey(input.sport) ? input.sport : "nfl") as SportKey;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "") ? input.date! : "";
  const competition = normalizeCompetition(sport, input.competition);
  return { sport, date, competition };
}

/**
 * Shared answers between viewers (Dec 12, 2026, game-day traffic). Every open Scores screen asks
 * for the same slate every few seconds; each ask re-read the same stored games and the same list
 * of game days. Viewers that reach the same server within the window now share one read: the
 * stored games for 1.5 seconds (far inside the 8-second re-check, and realtime still pushes every
 * score change straight to the screen), the game-day list for a minute (it changes when a schedule
 * does). Whenever this server pulls fresh scores, the shared copy is replaced with the fresh read.
 */
const SLATE_SHARE_MS = 1_500;
const DAYS_SHARE_MS = 60_000;
const shared = new Map<string, { at: number; value: Promise<unknown> }>();
function share<T>(key: string, ms: number, read: () => Promise<T>): Promise<T> {
  const hit = shared.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.value as Promise<T>;
  const value = read();
  shared.set(key, { at: Date.now(), value });
  // A failed read is never kept for the next viewer.
  value.catch(() => { if (shared.get(key)?.value === value) shared.delete(key); });
  if (shared.size > 200) for (const k of [...shared.keys()].slice(0, 50)) shared.delete(k);
  return value;
}

export const getScoreboard = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; date?: string; competition?: string; force?: boolean; quick?: boolean }) => ({
    ...clean(input ?? {}),
    // Soccer's cross-competition day ("all") keeps its own marker past normalization.
    allSoccer: input?.sport === "soccer" && input?.competition === "all",
    force: Boolean(input?.force),
    // Stored copy only, no feed pull: the first paint when switching sports. The normal read follows.
    quick: Boolean(input?.quick) && !input?.force,
  }))
  .handler(async ({ data }) => {
    if (data.allSoccer) {
      const { getSoccerDay } = await import("@/lib/soccer-day.server");
      return getSoccerDay(data.date, data.force);
    }
    const { listGames, syncScoreboard, resolveBestDate, gameDaysAround } = await import(
      "@/lib/sports-scores.server"
    );

    let seasonOver = false;
    let date = data.date;
    if (!date) {
      const best = await resolveBestDate(data.sport, data.competition);
      date = best.date;
      seasonOver = best.seasonOver;
    }

    const slateKey = `slate:${data.sport}:${data.competition}:${date}`;
    // A forced refresh always reads for itself.
    let games = data.force ? await listGames(data.sport, date, data.competition) : await share(slateKey, SLATE_SHARE_MS, () => listGames(data.sport, date, data.competition));
    const newest = games.reduce((max, g) => Math.max(max, new Date(g.updatedAt).getTime()), 0);
    const live = games.some((g) => g.status === "in");
    // Live/soon slates stay on the live pace; finished and far-off slates don't make the reader wait on ESPN.
    const { slateRefreshMs } = await import("@/lib/score-freshness");
    const { easternDayKey } = await import("@/lib/sports-config");
    const limit = slateRefreshMs(games, date, easternDayKey());
    // A browser "force" counts at most once every 3 s per slate across all servers.
    const force = data.force && (await (await import("@/lib/shared-refresh.server")).claimRefresh(`force:board:${data.sport}:${data.competition}:${date}`, 3_000));
    if (!(data.quick && games.length > 0) && (force || games.length === 0 || Date.now() - newest > limit)) {
      const { gated } = await import("@/lib/refresh-gate.server");
      const { overlayFastLive } = await import("@/lib/sports-scores.server");
      const { hasFastScores } = await import("@/lib/fast-live.server");
      const key = `${data.sport}:${data.competition}:${date}`;
      const fast = live && hasFastScores(data.sport);
      if (fast) await gated(`fast:${key}`, 3_000, () => overlayFastLive(data.sport, date));
      const full = () => gated(`full:${key}`, fast ? FULL_SYNC_MS : 3_000, () => syncScoreboard(data.sport, date, data.competition));
      // Live slate with fresh fast scores already stored: answer now, finish the full ESPN pull after
      // the response (stale-while-refresh). Forced pulls and empty slates still wait for it.
      const { runInBackground } = await import("@/lib/background.server");
      if (!(fast && !force && games.length > 0 && runInBackground(full))) await full();
      // Fresh scores were just pulled: read them and make that the shared copy.
      const fresh = listGames(data.sport, date, data.competition);
      shared.set(slateKey, { at: Date.now(), value: fresh });
      games = await fresh;
    }

    const days = await share(`days:${data.sport}:${data.competition}:${date}`, DAYS_SHARE_MS, () => gameDaysAround(data.sport, date, 2, 4, data.competition)).catch(() => [date]);
    return {
      sport: data.sport,
      competition: data.competition,
      date,
      seasonOver,
      days,
      live: games.some((g) => g.status === "in"),
      games,
    };
  });

/** Every day this league plays in a given month, for the calendar picker. */
export const getGameDays = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; month?: string; competition?: string }) => ({
    ...clean(input ?? {}),
    month: /^\d{4}-\d{2}$/.test(input?.month ?? "") ? input!.month! : new Date().toISOString().slice(0, 7),
  }))
  .handler(async ({ data }) => {
    const { ensureMonths, listGameDays } = await import("@/lib/sports-scores.server");
    await ensureMonths(data.sport, [data.month], data.competition).catch(() => null);
    const year = Number(data.month.slice(0, 4));
    const mon = Number(data.month.slice(5, 7));
    const last = new Date(year, mon, 0).getDate();
    const days = await listGameDays(data.sport, `${data.month}-01`, `${data.month}-${String(last).padStart(2, "0")}`, data.competition);
    return { sport: data.sport, competition: data.competition, month: data.month, days };
  });

type GameRow = { status: string; updatedAt: string; startTime: string | null; gameDate: string };

/**
 * Shared, gated pull for one game. A watched live game in the hot set gets
 * its score and plays pulled about once a second (shared by every viewer);
 * otherwise the normal pace applies.
 */
async function pullGame(sport: SportKey, competition: string, gameId: string, game: GameRow, force = false) {
  const { syncPlays, syncScoreboard, overlayFastLive } = await import("@/lib/sports-scores.server");
  const { gated, heartbeat, isHot } = await import("@/lib/refresh-gate.server");
  const { hasFastScores } = await import("@/lib/fast-live.server");
  const gk = `${sport}:${competition}:${gameId}`;
  const live = game.status === "in";
  if (live) heartbeat(gk);
  const hot = live && isHot(gk);
  if (game.status !== "post") {
    const age = Date.now() - new Date(game.updatedAt).getTime();
    const soon = game.status === "pre" && game.startTime !== null && new Date(game.startTime).getTime() - Date.now() < 20 * 60_000;
    if (force || hot || age > (live ? 2_500 : soon ? 8_000 : STALE_IDLE_MS)) {
      const key = `${sport}:${competition}:${game.gameDate}`;
      const fast = live && hasFastScores(sport);
      if (fast) await gated(`fast:${key}`, hot ? 1_000 : 3_000, () => overlayFastLive(sport, game.gameDate));
      await gated(`full:${key}`, fast ? FULL_SYNC_MS : hot ? 2_000 : 4_000, () => syncScoreboard(sport, game.gameDate, competition));
    }
  }
  if (game.status !== "pre") {
    await gated(`plays:${sport}:${gameId}`, hot ? 1_000 : live ? 2_500 : 10 * 60_000, () => syncPlays(sport, gameId, competition));
  }
}

/** Cheap heartbeat from an open live game page: refreshes, returns nothing heavy. */
export const pingScoreGame = createServerFn({ method: "POST" })
  .inputValidator((input: { sport?: string; competition?: string; gameId: string }) => ({
    ...clean(input),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { claimRefresh } = await import("@/lib/shared-refresh.server");
    // `pulled: false` tells the page another viewer is already keeping this game fresh, so it can back off.
    if (!await claimRefresh(`heartbeat:${data.sport}:${data.competition}:${data.gameId}`, 1000)) return { live: true, pulled: false };
    const { getSportGameRow } = await import("@/lib/sports-scores.server");
    const game = await getSportGameRow(data.sport, data.gameId, data.competition);
    if (!game || game.status !== "in") return { live: false, pulled: false };
    await pullGame(data.sport, data.competition, data.gameId, game);
    return { live: true, pulled: true };
  });


/** Every play's score for one game (the Game tab's flow). Read-only, from storage. */
export const getGameScoreSeries = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; competition?: string; gameId: string }) => ({ ...clean(input), gameId: String(input.gameId).slice(0, 40) }))
  .handler(async ({ data }) => {
    const { listScoreSeries } = await import("@/lib/sports-scores.server");
    return { plays: await listScoreSeries(data.sport, data.gameId, data.competition) };
  });

export const getScoreGame = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; competition?: string; gameId: string; force?: boolean; afterSequence?: number }) => ({
    ...clean(input),
    gameId: String(input.gameId).slice(0, 40),
    force: Boolean(input?.force),
    afterSequence: Number.isFinite(Number(input?.afterSequence)) && input?.afterSequence != null ? Number(input.afterSequence) : undefined,
  }))
  .handler(async ({ data }) => {
    const { getSportGameRow, getGameById, listGamePlays, getGamePreview } = await import(
      "@/lib/sports-scores.server"
    );

    let game = await getSportGameRow(data.sport, data.gameId, data.competition);
    if (!game) game = await getGameById(data.sport, data.gameId, data.competition).catch(() => null);
    const readPlays = () => {
      if (!game) return Promise.resolve([] as Awaited<ReturnType<typeof listGamePlays>>);
      // While live, the page sends the newest play it already has, so only new plays travel.
      const incremental = game.status === "in" && data.afterSequence !== undefined;
      return listGamePlays(data.sport, data.gameId, game.status === "post" ? 600 : 100, data.competition, incremental ? data.afterSequence : undefined);
    };
    let plays = await readPlays();
    if (game) {
      // A browser "force" counts at most once every 3 s per game across all servers.
      const force = data.force && (await (await import("@/lib/shared-refresh.server")).claimRefresh(`force:game:${data.sport}:${data.competition}:${data.gameId}`, 3_000));
      // Watched live games are kept current by the viewers' heartbeat and realtime, and long-final
      // games don't change — answer those from storage instead of waiting on ESPN.
      const { gameNeedsPull } = await import("@/lib/score-freshness");
      if (force || gameNeedsPull(game, plays.length > 0 || data.afterSequence !== undefined)) {
        await pullGame(data.sport, data.competition, data.gameId, game, force);
        if (game.status !== "post") game = (await getSportGameRow(data.sport, data.gameId, data.competition)) ?? game;
        plays = await readPlays();
      }
    }
    const incremental = Boolean(game && game.status === "in" && data.afterSequence !== undefined);
    // A game that has not started still deserves a screen worth looking at.
    const preview =
      game && game.status === "pre" ? await getGamePreview(data.sport, data.gameId, data.competition).catch(() => null) : null;
    return { game, plays, preview, incremental };
  });

/**
 * How many games are in progress per sport, for the sport picker badges.
 * One small read instead of every sport's full scoreboard polling at once.
 */
export const getLiveCounts = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { easternDayKey } = await import("@/lib/sports-config");
  const { data } = await supabaseAdmin
    .from("sport_games")
    .select("sport")
    .eq("status", "in")
    .in("game_date", [easternDayKey(new Date(), -1), easternDayKey()])
    .limit(1000);
  const counts: Record<string, number> = {};
  for (const row of data ?? []) counts[row.sport] = (counts[row.sport] ?? 0) + 1;
  // NASCAR, F1, golf and tennis live in stored event boards, not sport_games.
  const { liveEventCounts } = await import("@/lib/event-snapshots.server");
  const events = await liveEventCounts().catch(() => ({} as Record<string, number>));
  for (const [sport, n] of Object.entries(events)) counts[sport] = (counts[sport] ?? 0) + n;
  return counts;
});

/** One league's standings table. Public. */
export const getStandings = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; competition?: string; season?: number }) => ({
    ...clean(input ?? {}),
    season: Number.isInteger(input?.season) && input!.season! > 1990 && input!.season! < 2100 ? input!.season : undefined,
  }))
  .handler(async ({ data }) => {
    const { listStandings } = await import("@/lib/sports-scores.server");
    const { groups, ranked, season } = await listStandings(data.sport, data.competition, data.season);
    return { sport: data.sport, competition: data.competition, groups, ranked, season };
  });

/** A signed-in user's favourite teams and league order. */
export const getSportPrefs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("user_sport_prefs")
      .select("sport_order, favorite_teams")
      .eq("user_id", context.userId)
      .maybeSingle();
    return {
      order: (data?.sport_order as string[] | null) ?? [],
      favorites: (data?.favorite_teams as Record<string, string[]> | null) ?? {},
    };
  });

export const saveSportPrefs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { order?: string[]; favorites?: Record<string, string[]> }) => ({
    // Every sport fits (15 today); cutting at 10 used to drop the last five.
    order: (input.order ?? []).filter(isSportKey).filter((k, i, a) => a.indexOf(k) === i).slice(0, 30),
    favorites: input.favorites ?? undefined,
  }))
  .handler(async ({ data, context }) => {
    const patch = {
      user_id: context.userId,
      updated_at: new Date().toISOString(),
      ...(data.order.length > 0 ? { sport_order: data.order } : {}),
      ...(data.favorites ? { favorite_teams: data.favorites } : {}),
    };
    const { error } = await context.supabase.from("user_sport_prefs").upsert(patch, { onConflict: "user_id" });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Star / unstar a team inside one league. */
export const toggleFavoriteTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string; code: string }) => ({
    sport: clean(input ?? {}).sport,
    code: String(input.code).slice(0, 12),
  }))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("user_sport_prefs")
      .select("favorite_teams")
      .eq("user_id", context.userId)
      .maybeSingle();
    const favorites = { ...((row?.favorite_teams as Record<string, string[]> | null) ?? {}) };
    const current = favorites[data.sport] ?? [];
    favorites[data.sport] = current.includes(data.code)
      ? current.filter((c) => c !== data.code)
      : [...current, data.code].slice(0, 20);
    const { error } = await context.supabase
      .from("user_sport_prefs")
      .upsert(
        { user_id: context.userId, favorite_teams: favorites, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
    if (error) throw new Error(error.message);
    return { favorites };
  });

/** Full live box score for one game. Public. */
export const getGameBoxScore = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; competition?: string; gameId: string }) => ({
    ...clean(input),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { getBoxScore } = await import("@/lib/sports-scores.server");
    const box = await getBoxScore(data.sport, data.gameId, data.competition).catch(() => null);
    return box ?? { linescore: null, teamStats: null, tables: [] };
  });

/** The live "what's happening now" panel for one game. Public. */
export const getLiveSituation = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; competition?: string; gameId?: string; status?: string }) => ({
    sport: (isSportKey(input?.sport) ? input.sport : "nfl") as SportKey,
    gameId: String(input?.gameId ?? ""),
    competition: normalizeCompetition(isSportKey(input?.sport) ? input.sport : "nfl", input?.competition),
    status: (["pre", "in", "post"].includes(String(input?.status)) ? input!.status : "in") as
      | "pre"
      | "in"
      | "post",
  }))
  .handler(async ({ data }) => {
    if (!data.gameId) return { card: null };
    const { buildSituation } = await import("@/lib/live-situation.server");
    const card = await buildSituation(data.sport, data.gameId, data.status, data.competition);
    return { card };
  });
