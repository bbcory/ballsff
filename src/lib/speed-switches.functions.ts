import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanModes, SPEED_SWITCH_NAMES, type SpeedModes } from "./speed-switches";

/* eslint-disable @typescript-eslint/no-explicit-any */
const KEY = "speed_switches";

/** Server-side read, shared with the launch-state call. */
export async function readSpeedModes(): Promise<SpeedModes> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await (supabaseAdmin as any).from("site_settings").select("value").eq("key", KEY).maybeSingle();
  return cleanModes(data?.value);
}

/** The switches' current settings. No secrets: every signed-in phone reads them. */
export const getSpeedSwitches = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ modes: await readSpeedModes() }));

export const setSpeedSwitch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ name: z.enum(SPEED_SWITCH_NAMES as [string, ...string[]]), mode: z.enum(["off", "admin", "everyone"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const modes = { ...(await readSpeedModes()), [data.name]: data.mode } as SpeedModes;
    const { error } = await (supabaseAdmin as any).from("site_settings").upsert({ key: KEY, value: modes, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) throw new Error(`Couldn't save: ${error.message}`);
    return { modes };
  });

export const speedSwitchesQuery = (enabled: boolean) =>
  queryOptions({ queryKey: ["speed-switches"], queryFn: () => getSpeedSwitches(), enabled, staleTime: 10 * 60_000 });
