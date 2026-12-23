/**
 * Which GOAT Ladder formula every league sees: one site switch (site_settings `goat_formula_v2`), off
 * until the site admin turns it on from History → GOAT Ladder. Off = goat-ladder.ts, on = goat-ladder-v2.ts.
 * Both are always computed (league-lore.functions.ts), so flipping it back is instant.
 */
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const KEY = "goat_formula_v2";

export const getGoatFormula = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("site_settings").select("value").eq("key", KEY).maybeSingle();
    if (error) throw new Error(`Couldn't read the ladder setting: ${error.message}`);
    return { live: (data?.value as { live?: unknown } | null)?.live === true };
  });

export const setGoatFormula = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { live: boolean }) => z.object({ live: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin.from("site_settings").upsert({ key: KEY, value: { live: data.live, at: now }, updated_at: now }, { onConflict: "key" });
    if (error) throw new Error(`Couldn't save: ${error.message}`);
    return { live: data.live };
  });

export const goatFormulaQuery = queryOptions({ queryKey: ["site-settings", KEY], queryFn: () => getGoatFormula(), staleTime: 60_000 });
