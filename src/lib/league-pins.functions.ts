import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * A person's league menu pins, kept with his account (lab_cache "menu-pins:<user>": league id ->
 * list of menu keys) so they follow him between devices. Private: only ever read for the signed-in
 * user. The phone also keeps a copy (use-league-pins.ts) so the menu never waits on this.
 */
const keyOf = (userId: string) => `menu-pins:${userId}`;
const clean = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((k): k is string => typeof k === "string" && k.length <= 40))].slice(0, 8) : null);

export const getMenuPins = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await (supabaseAdmin as unknown as { from: (t: string) => any }).from("lab_cache").select("payload").eq("key", keyOf(context.userId)).maybeSingle();
    const all = ((row?.payload as { leagues?: Record<string, unknown> } | null)?.leagues ?? {}) as Record<string, unknown>;
    return { pins: clean(all[data.leagueId]) };
  });

export const saveMenuPins = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; pins: string[] }) => ({ leagueId: String(d?.leagueId ?? "").slice(0, 40), pins: clean(d?.pins) ?? [] }))
  .handler(async ({ data, context }) => {
    if (!data.leagueId) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as unknown as { from: (t: string) => any };
    const { data: row } = await db.from("lab_cache").select("payload").eq("key", keyOf(context.userId)).maybeSingle();
    const leagues = { ...(((row?.payload as { leagues?: Record<string, string[]> } | null)?.leagues) ?? {}), [data.leagueId]: data.pins };
    // Keep the newest 30 leagues' pins at most.
    const keep = Object.fromEntries(Object.entries(leagues).slice(-30));
    await db.from("lab_cache").upsert({ key: keyOf(context.userId), payload: { leagues: keep }, built_at: new Date().toISOString() }, { onConflict: "key" });
    return { ok: true };
  });
