import { useQuery } from "@tanstack/react-query";

import { ballerStatusQuery } from "@/lib/baller.functions";

/**
 * True only when the Big Baller is switched on in Site admin → Big Baller and
 * his API key is set. Every place he appears checks this, so one switch hides
 * or shows him everywhere. False while loading, so he never flashes in.
 */
export function useBallerOn(): boolean {
  return useQuery(ballerStatusQuery).data?.on === true;
}
