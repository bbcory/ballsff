import { createServerFn } from "@tanstack/react-start";
import { fetchEspnPlayerCatalog, fetchEspnPlayerDetail, fetchWeekMatchupGrades, getEspnRankMovement } from "./espn-players.server";

export const getEspnPlayerCatalog = createServerFn({ method: "GET" })
  .inputValidator((data: { week: number }) => data)
  .handler(async ({ data }) => fetchEspnPlayerCatalog(data.week));

export const getPlayerRankMovement = createServerFn({ method: "GET" })
  .inputValidator((data: { week: number }) => data)
  .handler(async ({ data }) => getEspnRankMovement(data.week));

export const getEspnPlayerDetail = createServerFn({ method: "GET" })
  .inputValidator((data: { playerId: number; week: number }) => data)
  .handler(async ({ data }) => fetchEspnPlayerDetail(data.playerId, data.week));

export const getWeekMatchupGrades = createServerFn({ method: "GET" })
  .inputValidator((data: { week: number }) => data)
  .handler(async ({ data }) => fetchWeekMatchupGrades(data.week));
