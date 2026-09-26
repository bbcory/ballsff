import { createServerFn } from "@tanstack/react-start";
import { isSportKey, type SportKey } from "./sports-config";

function cleanSport(sport?: string): SportKey {
  return (isSportKey(sport) ? sport : "nfl") as SportKey;
}

export const getGameMoments = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; competition?: string; gameId: string }) => ({ sport: cleanSport(input.sport), competition: String(input.competition ?? "").slice(0, 40), gameId: String(input.gameId).slice(0, 40) }))
  .handler(async ({ data }) => {
    const { listGameMoments } = await import("./sports-moments.server");
    return { moments: await listGameMoments(data.sport, data.gameId, data.competition) };
  });

export const getPlayerMoments = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; athleteId: string }) => ({ sport: cleanSport(input.sport), athleteId: String(input.athleteId).slice(0, 40) }))
  .handler(async ({ data }) => {
    const { listPlayerMoments } = await import("./sports-moments.server");
    return { moments: await listPlayerMoments(data.sport, data.athleteId) };
  });

export const getDayMoments = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; competition?: string; date: string }) => ({ sport: cleanSport(input.sport), competition: String(input.competition ?? "").slice(0, 40), date: /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : "" }))
  .handler(async ({ data }) => {
    const { listDayMoments } = await import("./sports-moments.server");
    return { moments: data.date ? await listDayMoments(data.sport, data.date, data.competition) : [] };
  });