/**
 * Card Pay settings (site_settings `card_pay`): read by anyone signed in (the
 * guide shows the live numbers), changed by the site admin only. Rules in card-pay.ts.
 */
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeCardPay, type CardPaySettings } from "./card-pay";

/* eslint-disable @typescript-eslint/no-explicit-any */

const KEY = "card_pay";

async function isAdmin(context: any): Promise<boolean> {
  const { data } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return Boolean(data);
}

export const getCardPaySettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<CardPaySettings> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any).from("site_settings").select("value").eq("key", KEY).maybeSingle();
    return normalizeCardPay(data?.value);
  });

export const setCardPaySettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: CardPaySettings) => z.object({ on: z.boolean(), scale: z.number().min(0.25).max(4), cap: z.number().int().min(100).max(10_000) }).parse(d))
  .handler(async ({ data, context }): Promise<CardPaySettings> => {
    if (!(await isAdmin(context))) throw new Error("Site admin only.");
    const value = normalizeCardPay(data);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from("site_settings").upsert({ key: KEY, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw new Error(`Couldn't save: ${error.message}`);
    return value;
  });

export const cardPaySettingsQuery = (enabled: boolean) =>
  queryOptions({ queryKey: ["cards", "pay-settings"], queryFn: () => getCardPaySettings(), enabled, staleTime: 5 * 60_000 });
