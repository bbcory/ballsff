import { queryOptions } from "@tanstack/react-query";
import { getAwardsData } from "./awards.functions";

export const awardsQuery = queryOptions({
  queryKey: ["awards"],
  queryFn: () => getAwardsData(),
  staleTime: 1000 * 60,
});
