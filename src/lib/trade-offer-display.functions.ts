import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeTradeOfferDisplay, TRADE_OFFER_DISPLAY_KEY, type TradeOfferDisplay } from "./trade-offer-display";

/** Site admin only: choose what trade offer cards show. */
export const setTradeOfferDisplay = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Partial<TradeOfferDisplay>) => normalizeTradeOfferDisplay(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("site_settings")
      .upsert({ key: TRADE_OFFER_DISPLAY_KEY, value: { ...data }, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw new Error(error.message);
    return data;
  });
