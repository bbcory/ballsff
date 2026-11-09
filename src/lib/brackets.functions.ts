import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Bracket challenges: list, open, fill out and rank. Saving goes through the
 * server so the lock is enforced; the site admin builds and opens events.
 */

async function isSiteAdmin(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.rpc("has_role", { _user_id: userId, _role: "admin" });
  return data === true;
}
async function requireAdmin(userId: string) {
  if (!(await isSiteAdmin(userId))) throw new Error("Site admin only.");
}

const SPORTS = ["nfl", "nba", "nhl", "mlb", "ncaaf", "ncaam", "ncaaw"] as const;

export const listBracketEvents = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: z.string().max(12).optional() }).parse(d ?? {}))
  .handler(async ({ data, context }) => (await import("./brackets.server")).listEvents({ sport: data.sport, userId: context.userId }));

export const bracketEventsQuery = (sport?: string, enabled = true) =>
  queryOptions({
    queryKey: ["brackets", "list", sport ?? "all"],
    queryFn: () => listBracketEvents({ data: sport ? { sport } : {} }),
    enabled,
    staleTime: 5 * 60_000,
  });

export const getBracketEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(3).max(60), scope: z.enum(["all", "leagues"]).default("all") }).parse(d))
  .handler(async ({ data, context }) => {
    const admin = await isSiteAdmin(context.userId);
    return (await import("./brackets.server")).getEvent(data.slug, context.userId, { admin, scope: data.scope });
  });

export const bracketEventQuery = (slug: string, scope: "all" | "leagues" = "all") =>
  queryOptions({ queryKey: ["brackets", "event", slug, scope], queryFn: () => getBracketEvent({ data: { slug, scope } }), staleTime: 60_000 });

export const saveBracketEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      slug: z.string().min(3).max(60),
      picks: z.record(z.string().max(24), z.string().max(16)),
      tiebreak: z.number().int().min(0).max(400).nullable(),
      name: z.string().max(40).default(""),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`bracket-save:${context.userId}`, 60, 30))) throw new Error("Slow down a little and try again.");
    return (await import("./brackets.server")).saveEntry(context.userId, data.slug, { picks: data.picks, tiebreak: data.tiebreak, name: data.name });
  });

export const getBracketEntryPicks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(3).max(60), userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => (await import("./brackets.server")).getEntryPicks(data.slug, data.userId));

/* ------------------------------------------------------------ admin */

export const adminListBrackets = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.userId);
    return (await import("./brackets.server")).listEvents({ includeDrafts: true });
  });

export const adminCreateBracket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: z.enum(SPORTS), season: z.number().int().min(2024).max(2100) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    return (await import("./brackets.server")).createBracketEvent(data.sport, data.season);
  });

export const adminGetBracket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    return (await import("./brackets.server")).adminGetEvent(data.id);
  });

const teamSchema = z.object({ code: z.string().max(16), name: z.string().max(60), logo: z.string().max(400), seed: z.number().int().nullable() });

export const adminSaveBracket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      id: z.string().uuid(),
      name: z.string().max(80).optional(),
      lockAt: z.string().max(40).nullable().optional(),
      promo: z.boolean().optional(),
      status: z.enum(["draft", "open", "locked", "final"]).optional(),
      regions: z.array(z.object({ name: z.string().max(30), slots: z.array(teamSchema.nullable()).max(16) })).max(4).optional(),
      manual: z.object({ won: z.record(z.string(), z.array(z.string().max(16))), out: z.record(z.string(), z.number().int()), tiebreak: z.number().int().nullable().optional() }).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    const s = await import("./brackets.server");
    let structure: never | undefined;
    if (data.regions) {
      const ev = await s.adminGetEvent(data.id);
      if (!ev) throw new Error("Event not found.");
      const st = structuredClone(ev.structure);
      data.regions.forEach((r, i) => {
        if (!st.regions?.[i]) return;
        st.regions[i].name = r.name;
        st.regions[i].slots = r.slots.map((t, j) => (t ? { ...t, seed: st.regions[i].seeds?.[j] ?? t.seed } : null));
      });
      structure = st as never;
    }
    return s.adminUpdateEvent(data.id, {
      name: data.name, lockAt: data.lockAt, promo: data.promo, status: data.status, structure,
      ...(data.manual ? { manual: { won: data.manual.won, out: data.manual.out, tiebreak: data.manual.tiebreak ?? null } } : {}),
    });
  });

export const adminFillBracket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    return (await import("./brackets.server")).fillFromFeed(data.id);
  });

export const adminRefreshBracket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    return (await import("./brackets.server")).refreshEvent(data.id);
  });

export const adminBracketTeams = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: z.enum(SPORTS) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context.userId);
    return (await import("./brackets.server")).teamDirectory(data.sport);
  });

export const adminEnsureBowls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context.userId);
    return (await import("./brackets.server")).ensureBowlPickem();
  });
