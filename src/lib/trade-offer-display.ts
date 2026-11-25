import { queryOptions, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/**
 * What trade offer cards show (site admin, Admin → App features → Trade offers).
 * Off hides the numbers so people have to run the deal through the Trade Calculator themselves.
 */
// "public_" keys are readable by every signed-in person under the site_settings read policy (0211).
export const TRADE_OFFER_DISPLAY_KEY = "public_trade_offer_display";

export interface TradeOfferDisplay {
  /** Combined Value Grade on each side of an offer, plus the ▲ on the bigger side. */
  sideGrades: boolean;
  /** Value Grades on each player and side when an offer is shared to chat. */
  shareGrades: boolean;
  /** The verdict, % split, analysis, balancing ideas and player grades while building or countering a real offer. */
  builderGrade: boolean;
}

export const TRADE_OFFER_DISPLAY_DEFAULT: TradeOfferDisplay = { sideGrades: true, shareGrades: true, builderGrade: true };

export function normalizeTradeOfferDisplay(v: unknown): TradeOfferDisplay {
  const o = (v ?? {}) as Partial<Record<keyof TradeOfferDisplay, unknown>>;
  return {
    sideGrades: typeof o.sideGrades === "boolean" ? o.sideGrades : TRADE_OFFER_DISPLAY_DEFAULT.sideGrades,
    shareGrades: typeof o.shareGrades === "boolean" ? o.shareGrades : TRADE_OFFER_DISPLAY_DEFAULT.shareGrades,
    builderGrade: typeof o.builderGrade === "boolean" ? o.builderGrade : TRADE_OFFER_DISPLAY_DEFAULT.builderGrade,
  };
}

export const tradeOfferDisplayQuery = queryOptions({
  queryKey: ["site-settings", TRADE_OFFER_DISPLAY_KEY],
  queryFn: async () => {
    const { data } = await supabase.from("site_settings").select("value").eq("key", TRADE_OFFER_DISPLAY_KEY).maybeSingle();
    return normalizeTradeOfferDisplay(data?.value);
  },
  staleTime: 60_000,
});

/** Until the setting loads, nothing is shown (so a switched-off grade never flashes on screen). */
export function useTradeOfferDisplay(): TradeOfferDisplay {
  return useQuery(tradeOfferDisplayQuery).data ?? { sideGrades: false, shareGrades: false, builderGrade: false };
}
