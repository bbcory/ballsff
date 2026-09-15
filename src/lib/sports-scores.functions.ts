import { createServerFn } from "@tanstack/react-start";

import { isSportKey, type SportKey } from "@/lib/sports-config";

/** Public Live Scores endpoints. Everything here works signed out. */

const STALE_LIVE_MS = 8_000;
const STALE_IDLE_MS = 120_000;

function clean(input: { sport?: string; date?: string }) {
  const sport = (isSportKey(input.sport) ? input.sport : "nfl") as SportKey;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(input.date ?? "") ? input.date! : "";
  return { sport, date };
}

export const getScoreboard = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; date?: string }) => clean(input ?? {}))
  .handler(async ({ data }) => {
    const { listGames, syncScoreboard, resolveBestDate, gameDaysAround } = await import(
      "@/lib/sports-scores.server"
    );

    let seasonOver = false;
    let date = data.date;
    if (!date) {
      const best = await resolveBestDate(data.sport);
      date = best.date;
      seasonOver = best.seasonOver;
    }

    let games = await listGames(data.sport, date);
    const newest = games.reduce((max, g) => Math.max(max, new Date(g.updatedAt).getTime()), 0);
    const live = games.some((g) => g.status === "in");
    const limit = live ? STALE_LIVE_MS : STALE_IDLE_MS;
    if (games.length === 0 || Date.now() - newest > limit) {
      await syncScoreboard(data.sport, date).catch(() => null);
      games = await listGames(data.sport, date);
    }

    const days = await gameDaysAround(data.sport, date).catch(() => [date]);
    return {
      sport: data.sport,
      date,
      seasonOver,
      days,
      live: games.some((g) => g.status === "in"),
      games,
    };
  });

/** Every day this league plays in a given month, for the calendar picker. */
export const getGameDays = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; month?: string }) => ({
    sport: clean(input ?? {}).sport,
    month: /^\d{4}-\d{2}$/.test(input?.month ?? "") ? input!.month! : new Date().toISOString().slice(0, 7),
  }))
  .handler(async ({ data }) => {
    const { ensureMonths, listGameDays } = await import("@/lib/sports-scores.server");
    await ensureMonths(data.sport, [data.month]).catch(() => null);
    const year = Number(data.month.slice(0, 4));
    const mon = Number(data.month.slice(5, 7));
    const last = new Date(year, mon, 0).getDate();
    const days = await listGameDays(data.sport, `${data.month}-01`, `${data.month}-${String(last).padStart(2, "0")}`);
    return { sport: data.sport, month: data.month, days };
  });


export const getScoreGame = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; gameId: string }) => ({
    sport: clean(input).sport,
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { getSportGameRow, listGamePlays, syncPlays, syncScoreboard } = await import(
      "@/lib/sports-scores.server"
    );

    let game = await getSportGameRow(data.sport, data.gameId);
    if (game && game.status !== "post") {
      const age = Date.now() - new Date(game.updatedAt).getTime();
      if (age > (game.status === "in" ? STALE_LIVE_MS : STALE_IDLE_MS)) {
        await syncScoreboard(data.sport, game.gameDate).catch(() => null);
        game = await getSportGameRow(data.sport, data.gameId);
      }
    }
    if (game && game.status !== "pre") await syncPlays(data.sport, data.gameId).catch(() => null);
    const plays = game ? await listGamePlays(data.sport, data.gameId, 100) : [];
    return { game, plays };
  });
