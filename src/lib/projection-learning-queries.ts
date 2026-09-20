import { queryOptions } from "@tanstack/react-query";

import { getProjectionLearning } from "./projection-learning.functions";

export const projectionLearningQuery = queryOptions({
  queryKey: ["projection-learning"],
  queryFn: () => getProjectionLearning({ data: {} }),
  staleTime: 5 * 60_000,
});

export const POSITION_ORDER = ["QB", "RB", "WR", "TE", "K", "DEF"];
