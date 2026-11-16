/** Launch pop-ups: client → server bridge. Rules in launches.ts, I/O in launches.server.ts. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { LAUNCH_IDS } from "./launches";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function isAdmin(context: any): Promise<boolean> {
  const { data } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return Boolean(data);
}

/** The launch pop-up for you, if one is up (the site admin also sees it while it's off, to preview). */
export const getMyLaunch = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const l = await import("./launches.server");
    return l.myLaunch(context.userId, await isAdmin(context));
  });

/** Claim the launch's free box (once per person). */
export const claimLaunchBoxFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const l = await import("./launches.server");
    return l.claimLaunchBox(context.userId, await isAdmin(context));
  });

export const getLaunchAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await isAdmin(context))) throw new Error("Site admin only.");
    const l = await import("./launches.server");
    return l.launchAdmin();
  });

export const saveLaunchAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string | null; live: boolean; boxSize: number }) => z.object({ id: z.enum(LAUNCH_IDS).nullable(), live: z.boolean(), boxSize: z.number().int().min(0).max(30) }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context))) throw new Error("Site admin only.");
    const l = await import("./launches.server");
    return l.writeLaunch({ ...data, liveSince: null });
  });
