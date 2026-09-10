import { createServerFn } from "@tanstack/react-start";
import { fetchEspnPlayerCatalog } from "./espn-players.server";

export const getEspnPlayerCatalog = createServerFn({ method: "GET" })
  .inputValidator((data: { week: number }) => data)
  .handler(async ({ data }) => fetchEspnPlayerCatalog(data.week));
