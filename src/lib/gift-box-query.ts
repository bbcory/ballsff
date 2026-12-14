import { queryOptions } from "@tanstack/react-query";

import { giftBoxPopupFn } from "./packs.functions";

/**
 * "Is there a gift box waiting?" One definition, used by the tiny check that runs on every screen
 * (components/root-late.tsx) and by the pop-up itself, which only loads when the answer is yes.
 */
export const giftBoxQuery = (userId: string | null) =>
  queryOptions({
    queryKey: ["gift-box-popup", userId],
    queryFn: () => giftBoxPopupFn(),
    enabled: Boolean(userId),
    staleTime: 60_000,
    refetchInterval: 120_000,
    refetchOnWindowFocus: true,
  });
