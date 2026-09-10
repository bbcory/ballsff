import { createServerFn } from "@tanstack/react-start";
import { fetchEspnPlayerCatalog, getEspnRankMovement } from "./espn-players.server";

export const getEspnPlayerCatalog = createServerFn({ method: "GET" })
  .inputValidator((data: { week: number }) => data)
  .handler(async ({ data }) => fetchEspnPlayerCatalog(data.week));

export const getPlayerRankMovement = createServerFn({ method: "GET" })
  .inputValidator((data: { week: number }) => data)
  .handler(async ({ data }) => getEspnRankMovement(data.week));
