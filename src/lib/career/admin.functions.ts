/** Career admin: the only way in from the app. Admin calls are checked here, on the server, every time. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { BuildCopy, Op } from "./admin";

type Ctx = { supabase: { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown }> }; userId: string };
const server = () => import("./admin.server");
async function admin(context: unknown) {
  const s = await server();
  return { id: await s.mustBeAdmin(context as Ctx), ...s };
}

const word = z.string().max(60);
const num = z.number().int().min(-99).max(99);
const nums = z.record(word, num).refine((r) => Object.keys(r).length <= 60);
export const opSchema = z.discriminatedUnion("t", [
  z.object({ t: z.literal("ratings"), by: nums, ceil: z.record(word, z.number().int().min(0).max(99)).optional() }),
  z.object({ t: z.literal("points"), by: z.number().int().min(-500).max(500) }),
  z.object({ t: z.literal("badge"), id: word, name: word, to: z.number().int().min(0).max(5).nullable(), had: z.number().int().min(0).max(5).nullable().optional() }),
  z.object({ t: z.literal("gear"), id: word, name: word, to: z.boolean().nullable() }),
  z.object({ t: z.literal("move"), id: word, name: word, to: z.boolean().nullable() }),
]);
const ops = z.array(opSchema).min(1).max(60);
const careerId = z.string().min(3).max(60);
const sport = z.enum(["nfl", "nba"]);
const slot = z.number().int().min(0).max(2);
const build = z
  .object({ careerId, sport, slot, name: word, team: z.string().max(80), line: z.string().max(120), ovr: z.number().int().min(0).max(99), stage: word, updated: z.number(), player: z.record(z.string(), z.unknown()) })
  .refine((b) => JSON.stringify(b).length <= 20_000, "Too big.");

export const saveBuild = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => build.parse(d))
  .handler(async ({ data, context }) => (await server()).keepBuild((context as unknown as Ctx).userId, data as unknown as BuildCopy));

/** A career deleted on the phone: its copy goes too. The record of changes stays. */
export const dropCareerBuild = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport, slot, careerId }).parse(d))
  .handler(async ({ data, context }) => (await server()).dropBuild((context as unknown as Ctx).userId, data));

export const myCareerChanges = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ careerId }).parse(d))
  .handler(async ({ data, context }) => (await server()).waiting((context as unknown as Ctx).userId, data.careerId));

export const tookCareerChange = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), undo: z.array(opSchema).max(60), before: z.record(z.string(), z.unknown()), after: z.record(z.string(), z.unknown()) }).parse(d))
  .handler(async ({ data, context }) => (await server()).ack((context as unknown as Ctx).userId, data as { id: string; undo: Op[]; before: unknown; after: unknown }));

export const adminCareerPeople = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ q: z.string().max(60) }).parse(d))
  .handler(async ({ data, context }) => (await admin(context)).findPeople(data.q));

export const adminCareerBuilds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => (await admin(context)).buildsOf(data.userId));

export const adminCareerLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid(), careerId }).parse(d))
  .handler(async ({ data, context }) => (await admin(context)).logOf(data.userId, data.careerId));

export const adminCareerSend = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ userId: z.string().uuid(), sport, slot, careerId, summary: z.string().min(1).max(200), ops }).parse(d))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    await a.send(a.id, data as Parameters<typeof a.send>[1]);
  });

export const adminCareerUndo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    await a.undo(a.id, data.id);
  });
