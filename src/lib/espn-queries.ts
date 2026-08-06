import { queryOptions } from "@tanstack/react-query";
import { getEspnLeague } from "./espn.functions";

export const espnLeagueQuery = queryOptions({
  queryKey: ["espn-league"],
  queryFn: () => getEspnLeague(),
  staleTime: 1000 * 60 * 5,
});
