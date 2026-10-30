import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Stub } from "@/lib/stubs";

// Only game facts leave the server — never notes, photos or seat details.
const PUBLIC_COLS =
  "id, sport, competition, home_team, away_team, home_code, away_code, home_logo, away_logo, home_score, away_score, side, status, game_date, venue, stage, created_at";

/** The signed-in member's "show my Stubs on my profile" choice (off by default). */
export const getMyStubsShowcase = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("profiles").select("stubs_showcase").eq("user_id", context.userId).maybeSingle();
    return { on: Boolean(data?.stubs_showcase) };
  });

export const setMyStubsShowcase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { on: boolean }) => z.object({ on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("profiles").update({ stubs_showcase: data.on }).eq("user_id", context.userId);
    if (error) throw new Error("Could not save that setting.");
    return { on: data.on };
  });

/** A member's attended games, only when they opted in to showing them. */
export const getMemberStubsShowcase = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: prof } = await supabaseAdmin.from("profiles").select("stubs_showcase").eq("user_id", data.userId).maybeSingle();
    if (!prof?.stubs_showcase) return { on: false, stubs: [] as Stub[] };
    const { data: rows } = await supabaseAdmin
      .from("attendance")
      .select(PUBLIC_COLS)
      .eq("user_id", data.userId)
      .order("game_date", { ascending: false })
      .limit(300);
    return { on: true, stubs: (rows ?? []) as unknown as Stub[] };
  });
