import { queryOptions } from "@tanstack/react-query";
import { getGamesDot } from "@/lib/games.functions";

/** The Games tab dot: today's dailies are waiting. */
export const gamesDotQuery = () => queryOptions({ queryKey: ["games", "dot"], queryFn: () => getGamesDot(), staleTime: 5 * 60_000 });
