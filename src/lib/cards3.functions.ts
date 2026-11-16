/**
 * Cards 3.0 for everyone: one site switch (site_settings `cards3_live`), off until
 * the site admin turns it on from the Look Lab. While it's off only the admin's
 * own device preview (lib/cards3.ts) shows the new section.
 */
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* eslint-disable @typescript-eslint/no-explicit-any */

const KEY = "cards3_live";

async function isAdmin(context: any): Promise<boolean> {
  const { data } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return Boolean(data);
}

export const getCards3Live = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any).from("site_settings").select("value").eq("key", KEY).maybeSingle();
    return { live: Boolean((data?.value as { live?: boolean } | null)?.live) };
  });

export const setCards3Live = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { live: boolean }) => z.object({ live: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context))) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from("site_settings").upsert({ key: KEY, value: { live: data.live }, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw new Error(`Couldn't save: ${error.message}`);
    return { live: data.live };
  });

export const cards3LiveQuery = (enabled: boolean) =>
  queryOptions({ queryKey: ["cards3", "live"], queryFn: () => getCards3Live(), enabled, staleTime: 5 * 60_000 });
