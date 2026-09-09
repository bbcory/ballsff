import { createServerFn } from "@tanstack/react-start";
import { fetchEspnBoxscore, fetchEspnLeague } from "./espn.server";

export const getEspnLeague = createServerFn({ method: "GET" }).handler(async () => {
  return fetchEspnLeague();
});

export const getEspnBoxscore = createServerFn({ method: "GET" })
  .inputValidator((data: { week: number; homeTeamId: number }) => data)
  .handler(async ({ data }) => fetchEspnBoxscore(data.week, data.homeTeamId));
