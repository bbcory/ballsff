import { createServerFn } from "@tanstack/react-start";

import { easternDayKey, isSportKey, type SportKey } from "@/lib/sports-config";

/** BB Score reads. All public: grades are meant to be seen everywhere. */

function sportOf(input: { sport?: string } | undefined) {
  return (isSportKey(input?.sport) ? input!.sport : "nfl") as SportKey;
}

export const getGameGrades = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; gameId: string }) => ({
    sport: sportOf(input),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { harvestGame, listGameGrades } = await import("@/lib/bb-score.server");
    try {
      await harvestGame(data.sport, data.gameId);
    } catch {
      // Fall back to whatever we already stored.
    }
    return { grades: await listGameGrades(data.sport, data.gameId) };
  });

export const getTopGrades = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; date?: string } | undefined) => ({
    sport: sportOf(input),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(input?.date)) ? String(input!.date) : easternDayKey(),
  }))
  .handler(async ({ data }) => {
    const { listTopGrades } = await import("@/lib/bb-score.server");
    return { grades: await listTopGrades(data.sport, data.date, 10) };
  });

export const getDailyGrades = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; date?: string } | undefined) => ({
    sport: sportOf(input),
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(input?.date)) ? String(input!.date) : easternDayKey(),
  }))
  .handler(async ({ data }) => {
    const { listDailyGrades } = await import("@/lib/bb-score.server");
    const { rows, positions } = await listDailyGrades(data.sport, data.date);
    return { rows, positions, date: data.date, sport: data.sport };
  });

export const getAthleteGrades = createServerFn({ method: "GET" })
  .inputValidator((input: { athleteId: string }) => ({
    athleteId: String(input.athleteId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { listAthleteGrades } = await import("@/lib/bb-score.server");
    return listAthleteGrades(data.athleteId, 10);
  });
