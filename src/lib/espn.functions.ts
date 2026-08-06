import { createServerFn } from "@tanstack/react-start";
import { fetchEspnLeague } from "./espn.server";

export const getEspnLeague = createServerFn({ method: "GET" }).handler(async () => {
  return fetchEspnLeague();
});
