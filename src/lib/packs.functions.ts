/**
 * Cards 2.0: client → server bridge for packs, the binder, crafting,
 * Multiplier Cards and Set Studio. Rolls and writes happen server-side only
 * (packs.server.ts + the 0179 SQL functions). BB Points have no cash value.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CARD_SPORTS, tierFor, type CardTier } from "./cards";
import { GIFT_FLOORS, PACK_KINDS, SET_DESIGNS, collectionXp, packSport, tierChange, type CardSetInfo, type PackKind } from "./packs";
import { VAULT_FLOORS } from "./points";
import { PACK_TYPES } from "./pack-types";
import { explained, friendly } from "./cards.functions";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const sportSchema = z.enum(CARD_SPORTS);
const athleteSchema = z.string().regex(/^[0-9A-Za-z_-]{1,40}$/);

async function requireAdmin(context: any) {
  const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Site admin only.");
}

/** Live set (public): for signed-out visitors and the intro. */
export const getLiveSet = createServerFn({ method: "GET" }).handler(async () => {
  const packs = await import("./packs.server");
  const db = await admin();
  const state = await packs.packState(db, null);
  return { set: state.set, next: state.next, day: state.day };
});

/** Cheap check for the nav dot and banners: is today's free pack waiting? */
export const getPackBadge = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const packs = await import("./packs.server");
    const { activeSet, FREE_PACKS_PER_DAY } = await import("./packs");
    const db = await admin();
    try {
      const day = await packs.today();
      const sets = await packs.loadSets(db);
      const set = activeSet(sets, day);
      if (!set) return { ready: false as const, set: null };
      let fq = db.from("pack_opens").select("id", { count: "exact", head: true }).eq("user_id", context.userId).eq("day", day).eq("free", true);
      if (await packs.resumeReady(db)) fq = fq.is("gift_id", null);
      const { count } = await fq;
      return { ready: (count ?? 0) < FREE_PACKS_PER_DAY, today: day, set: { name: set.name, number: set.number, color: set.color, design: set.design, tagline: set.tagline, startsOn: set.startsOn } };
    } catch {
      return { ready: false as const, set: null };
    }
  });

/** The pack store: live set, packs left today, guarantees, Set Points. */
export const getPackStore = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const packs = await import("./packs.server");
    const db = await admin();
    const [state, { data: wallet }] = await Promise.all([packs.packState(db, context.userId), db.rpc("predict_wallet", { _uid: context.userId })]);
    return { ...state, balance: Number((wallet as any)?.balance ?? 0) };
  });

/** Site admin only: the pack limit switches (purchase limit, free limit, limits on the admin's own account). */
export const getPackLimits = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Only the site admin can see this.");
    const packs = await import("./packs.server");
    return packs.packLimits(await admin());
  });

export const setPackLimits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { boughtOn: boolean; freeOn: boolean; adminOn: boolean }) =>
    z.object({ boughtOn: z.boolean(), freeOn: z.boolean(), adminOn: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Only the site admin can change this.");
    const packs = await import("./packs.server");
    await packs.savePackLimits(await admin(), data);
    return data;
  });

/** Player Card XP per athlete (live + collection), for level-up detection around a pack. */
async function cardXpFor(db: any, userId: string, sport: string, athleteIds: string[]) {
  const packs = await import("./packs.server");
  const out = new Map<string, { cardId: string; xp: number }>();
  if (!athleteIds.length) return out;
  const { data: cards } = await db.from("user_cards").select("id, athlete_id, xp").eq("user_id", userId).eq("sport", sport).in("athlete_id", athleteIds);
  if (!(cards ?? []).length) return out;
  const setCards = (await packs.loadSetCards(db, userId)).filter((c) => c.sport === sport && (athleteIds.includes(c.athleteId) || (c.partnerId != null && athleteIds.includes(c.partnerId))));
  const byAthlete = packs.collectionByAthlete(setCards);
  for (const c of (cards ?? []) as any[]) {
    const col = byAthlete.get(`${sport}:${c.athlete_id}`) ?? collectionXp([]);
    out.set(c.athlete_id, { cardId: c.id, xp: Math.round((Number(c.xp) + col.xp) * 10) / 10 });
  }
  return out;
}

export interface PackLevelUp {
  athleteId: string;
  cardId: string;
  from: CardTier;
  to: CardTier;
  xpBefore: number;
  xpAfter: number;
}

/** Opens a pack (regular or Vault) and works out which of your Player Cards gained XP or levelled up. */
async function openAndScore(context: any, kind: PackKind, open: (hold: Promise<unknown>) => Promise<Awaited<ReturnType<typeof import("./packs.server").openPack>>>) {
  const db = await admin();
  try {
    const sport = packSport(kind);
    // The "before" XP is read while the pack is being rolled; the pack waits for it only
    // at the very end, right before it's committed, so the two never race.
    const beforeP = (async () => {
      const { data: owned } = await db.from("user_cards").select("athlete_id").eq("user_id", context.userId).eq("sport", sport).limit(2000);
      const ownedIds = ((owned ?? []) as any[]).map((r) => String(r.athlete_id));
      return cardXpFor(db, context.userId, sport, ownedIds);
    })();
    beforeP.catch(() => null);
    const res = await open(beforeP);
    const before = await beforeP;
    const touched = [...new Set(res.cards.flatMap((c) => [c.athleteId, ...(c.partnerId ? [c.partnerId] : [])]))].filter((id) => before.has(id));
    const after = await cardXpFor(db, context.userId, sport, touched);
    const levelUps: PackLevelUp[] = [];
    const gains: Record<string, { cardId: string; xpBefore: number; xpAfter: number; tier: CardTier }> = {};
    for (const id of touched) {
      const b = before.get(id)!;
      const a = after.get(id);
      if (!a) continue;
      gains[id] = { cardId: a.cardId, xpBefore: b.xp, xpAfter: a.xp, tier: tierFor(a.xp) };
      const change = tierChange(b.xp, a.xp);
      if (change) levelUps.push({ athleteId: id, cardId: a.cardId, ...change, xpBefore: b.xp, xpAfter: a.xp });
    }
    const full = { ...res, levelUps, gains };
    // Saved so a pack closed mid-reveal reopens with exactly these cards (never rerolled).
    const gifts = await import("./pack-gifts.server");
    await gifts.saveReveal(db, context.userId, res.packId, full).catch((err) => console.error("[packs] save reveal", err));
    return full;
  } catch (e: any) {
    if (String(e?.message ?? "").includes("NO_VAULT_PACK")) throw new Error("You don't have that Vault pack.");
    throw await explained(context, e, "Couldn't open this pack. Try again.");
  }
}

export const openPackFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: string; free: boolean; type?: string; target?: string | null }) => ({
    kind: z.enum(PACK_KINDS).parse(d.kind),
    free: Boolean(d.free),
    type: z.enum(PACK_TYPES).default("regular").parse(d.type ?? "regular"),
    target: z.string().trim().max(40).nullable().optional().parse(d.target ?? null) ?? null,
  }))
  .handler(async ({ data, context }) => {
    const packs = await import("./packs.server");
    return openAndScore(context, data.kind, (hold) => packs.openPack(context.userId, data.kind, data.free, { type: data.type, target: data.target, hold }));
  });

/** Teams that have a Team pack this season (by pack kind). */
export const getPackTeams = createServerFn({ method: "GET" })
  .inputValidator((d: { kind: string }) => ({ kind: z.enum(PACK_KINDS).parse(d.kind) }))
  .handler(async ({ data }) => {
    const packs = await import("./packs.server");
    return packs.packTeams(await admin(), data.kind);
  });

/** One player's Player pack: games, best games, whether it can open. */
export const getPlayerPackInfo = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: string; athleteId: string }) => ({ kind: z.enum(PACK_KINDS).parse(d.kind), athleteId: athleteSchema.parse(String(d.athleteId)) }))
  .handler(async ({ data, context }) => {
    const packs = await import("./packs.server");
    return packs.playerPackInfo(await admin(), context.userId, data.kind, data.athleteId);
  });

/** Site admin only: every pack setting (types, limits, prices, luck, guarantees). */
export const getPackSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const packs = await import("./packs.server");
    return packs.packSettings(await admin());
  });

export const savePackSettingsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Record<string, unknown>) => z.record(z.string(), z.unknown()).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const packs = await import("./packs.server");
    return packs.savePackSettings(await admin(), data);
  });

/** Opens one of your Vault packs (BB Level rewards): free, with a guaranteed best card. */
export const openVaultPackFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: string; floor: string }) => ({ kind: z.enum(PACK_KINDS).parse(d.kind), floor: z.enum(VAULT_FLOORS).parse(d.floor) }))
  .handler(async ({ data, context }) => {
    const packs = await import("./packs.server");
    return openAndScore(context, data.kind, (hold) => packs.openVaultPack(context.userId, data.kind, data.floor, hold));
  });

/** Your Vault packs (BB Level rewards), by floor. */
export const myVaultPacks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { getProgress } = await import("./points.server");
    const p = await getProgress(db, context.userId);
    return { vault: p?.vault_packs ?? {}, bonus: p?.bonus_packs ?? 0 };
  });

/** Your binder: every Set Card, Multiplier Cards, sets and Set Points. */
export const getBinder = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const packs = await import("./packs.server");
    const db = await admin();
    const sets = await packs.loadSets(db);
    const [cards, multipliers, { data: s }] = await Promise.all([
      packs.loadSetCards(db, context.userId, sets),
      packs.loadMultipliers(db, context.userId),
      db.from("card_settings").select("set_points").eq("user_id", context.userId).maybeSingle(),
    ]);
    return { cards, multipliers, sets, setPoints: Number(s?.set_points ?? 0) };
  });

export const getCraftOptions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; athleteId: string }) => ({ sport: sportSchema.parse(d.sport), athleteId: athleteSchema.parse(String(d.athleteId)) }))
  .handler(async ({ data, context }) => {
    const packs = await import("./packs.server");
    return packs.craftOptions(context.userId, data.sport, data.athleteId);
  });

export const craftSetCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; athleteId: string; gameId: string }) => ({
    sport: sportSchema.parse(d.sport),
    athleteId: athleteSchema.parse(String(d.athleteId)),
    gameId: z.string().regex(/^[0-9A-Za-z_:-]{1,60}$/).parse(String(d.gameId)),
  }))
  .handler(async ({ data, context }) => {
    const packs = await import("./packs.server");
    try {
      return await packs.craftCard(context.userId, data.sport, data.athleteId, data.gameId);
    } catch (e: any) {
      throw await explained(context, e, "Couldn't make this card. Try again.");
    }
  });

export const applyMultiplier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { multiplierId: string; cardId: string }) => ({ multiplierId: z.string().uuid().parse(d.multiplierId), cardId: z.string().uuid().parse(d.cardId) }))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: card } = await db.from("user_cards").select("id, sport, athlete_id, xp").eq("id", data.cardId).eq("user_id", context.userId).maybeSingle();
    if (!card) throw new Error(friendly({ message: "NO_CARD" }, "").message);
    const xp = await cardXpFor(db, context.userId, card.sport, [card.athlete_id]);
    const { multiplierSlots } = await import("./packs");
    const slots = multiplierSlots(tierFor(xp.get(card.athlete_id)?.xp ?? Number(card.xp)));
    const { error } = await db.rpc("multiplier_apply", { _uid: context.userId, _mult: data.multiplierId, _card: data.cardId, _slots: slots });
    if (error) throw await explained(context, error, "Couldn't place this Multiplier. Try again.");
    return { ok: true };
  });

export const removeMultiplier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { multiplierId: string }) => ({ multiplierId: z.string().uuid().parse(d.multiplierId) }))
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { error } = await db.rpc("multiplier_remove", { _uid: context.userId, _mult: data.multiplierId });
    if (error) throw await explained(context, error, "Couldn't remove this Multiplier. Try again.");
    return { ok: true };
  });

/* ------------------------------------------------------------ Set Studio */

export const getSetStudio = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const packs = await import("./packs.server");
    const db = await admin();
    const [sets, audit, day] = await Promise.all([packs.loadSets(db, true), packs.packAudit(db), packs.today()]);
    return { sets, audit, day };
  });

const setSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,30}$/),
  number: z.number().int().min(0).max(999),
  name: z.string().trim().min(2).max(24),
  design: z.enum(SET_DESIGNS),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  tagline: z.string().trim().max(120),
  startsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  approved: z.boolean(),
});

export const saveCardSet = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Omit<CardSetInfo, "legacy">) => setSchema.parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    if (data.endsOn < data.startsOn) throw new Error("The end date is before the start date.");
    const db = await admin();
    const { data: existing } = await db.from("card_sets").select("legacy").eq("id", data.id).maybeSingle();
    if (existing?.legacy) throw new Error("Legacy sets can't be edited.");
    // Live windows can't overlap, so one set is live on any day.
    const { data: overlap } = await db.from("card_sets").select("id, name").eq("approved", true).eq("legacy", false).neq("id", data.id)
      .lte("starts_on", data.endsOn).gte("ends_on", data.startsOn).limit(1);
    if (data.approved && (overlap ?? []).length) throw new Error(`Those dates overlap ${(overlap as any[])[0].name}.`);
    const { error } = await db.from("card_sets").upsert({
      id: data.id, number: data.number, name: data.name, design: data.design, color: data.color, tagline: data.tagline,
      starts_on: data.startsOn, ends_on: data.endsOn, approved: data.approved, updated_at: new Date().toISOString(),
    }, { onConflict: "id" });
    if (error) throw new Error("Couldn't save this set.");
    return { ok: true };
  });

/** Site admin: pause or restart set rotation (rewrites set dates in one go; see pauseRotation/resumeRotation). */
export const setCardRotation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { on: boolean }) => z.object({ on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const packs = await import("./packs.server");
    const { pauseRotation, resumeRotation, rotationPaused } = await import("./packs");
    const db = await admin();
    const [sets, day] = await Promise.all([packs.loadSets(db, true), packs.today()]);
    const paused = rotationPaused(sets, day);
    if (data.on === !paused) return { ok: true, changed: 0 };
    const plan = data.on ? resumeRotation(sets, day) : pauseRotation(sets, day);
    if (!plan.length) throw new Error("No live set to hold. Schedule one in Set Studio first.");
    // Write in an order that never leaves two approved sets overlapping:
    // pausing moves later sets out before extending the live one; resuming shortens it first.
    const ordered = data.on ? plan : [...plan.slice(1), plan[0]!];
    for (const u of ordered) {
      const { error } = await db.from("card_sets").update({ starts_on: u.startsOn, ends_on: u.endsOn, updated_at: new Date().toISOString() }).eq("id", u.id);
      if (error) throw new Error("Couldn't update the set dates. Try again.");
    }
    return { ok: true, changed: plan.length };
  });

/** Today's top pulls (public). Usernames only; anyone with "Hide my pulls" on is left out. */
export const getTopPulls = createServerFn({ method: "GET" }).handler(async () => {
  const packs = await import("./packs.server");
  try {
    return await packs.topPulls(await admin(), 10);
  } catch {
    return { day: "", pulls: [] as Awaited<ReturnType<typeof packs.topPulls>>["pulls"] };
  }
});

export const getHidePulls = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const packs = await import("./packs.server");
    return { hide: await packs.getHidePulls(await admin(), context.userId) };
  });

export const setHidePulls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { hide: boolean }) => z.object({ hide: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const packs = await import("./packs.server");
    const db = await admin();
    if (!(await packs.expansionReady(db))) throw new Error("Cards are updating. Try again in a minute.");
    await packs.setHidePulls(db, context.userId, data.hide);
    return { hide: data.hide };
  });

/* --------------------------------------------- site admin: pack odds boosts */

const FLOORS = ["holo", "refractor", "ice", "glass", "nebula", "goldfoil", "molten", "super", "black"] as const;

/** Site admin only: every boost (running or used up), plus who "me" is. */
export const getOddsBoosts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const packs = await import("./packs.server");
    const db = await admin();
    const { data: me } = await db.from("profiles").select("username, display_name").eq("user_id", context.userId).maybeSingle();
    try {
      return { ready: true, me: { userId: context.userId, username: String(me?.username ?? ""), displayName: String(me?.display_name ?? "") }, boosts: await packs.listBoosts(db) };
    } catch {
      return { ready: false, me: { userId: context.userId, username: String(me?.username ?? ""), displayName: String(me?.display_name ?? "") }, boosts: [] };
    }
  });

/** Site admin only: find people by username or display name. */
export const searchCardUsers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { q: string }) => z.object({ q: z.string().trim().min(1).max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const db = await admin();
    const q = data.q.replace(/[%_,()]/g, "");
    const { data: rows } = await db.from("profiles").select("user_id, username, display_name").or(`username.ilike.%${q}%,display_name.ilike.%${q}%`).limit(12);
    return ((rows ?? []) as any[]).map((r) => ({ userId: String(r.user_id), username: String(r.username ?? ""), displayName: String(r.display_name ?? "") }));
  });

/** Site admin only: set (or replace) one person's boost. */
export const saveOddsBoost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; luck: number; floor: string | null; inserts: number; freePerDay: number | null; packsLeft: number | null; days: number | null; note: string; packTypes?: string[] }) =>
    z.object({
      userId: z.string().uuid(),
      luck: z.number().min(1).max(100),
      floor: z.enum(FLOORS).nullable(),
      inserts: z.number().min(1).max(50),
      freePerDay: z.number().int().min(0).max(999).nullable(),
      packsLeft: z.number().int().min(1).max(10000).nullable(),
      days: z.number().int().min(1).max(365).nullable(),
      note: z.string().max(120),
      packTypes: z.array(z.enum(PACK_TYPES)).max(3).default([]),
    }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const packs = await import("./packs.server");
    const expiresAt = data.days ? new Date(Date.now() + data.days * 86_400_000).toISOString() : null;
    try {
      await packs.saveBoost(await admin(), context.userId, { userId: data.userId, luck: data.luck, floor: data.floor, inserts: data.inserts, freePerDay: data.freePerDay, packsLeft: data.packsLeft, expiresAt, note: data.note, packTypes: data.packTypes });
    } catch (e: any) {
      throw new Error(String(e?.message) === "BOOSTS_NOT_READY" ? "Ask Lovable to apply pending database migrations first." : "Couldn't save that boost.");
    }
    return { ok: true };
  });

export const removeOddsBoost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const packs = await import("./packs.server");
    await packs.removeBoost(await admin(), data.userId);
    return { ok: true };
  });

/** Binder rankings (public): everyone's Binder Value, highest first. */
export const getBinderRankings = createServerFn({ method: "GET" }).handler(async () => {
  const packs = await import("./packs.server");
  return { ranks: await packs.binderRankings(await admin()) };
});

/** Someone's binder, read-only. Private binders return hidden. */
export const getUserBinder = createServerFn({ method: "GET" })
  .inputValidator((d: { userId: string }) => z.object({ userId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const packs = await import("./packs.server");
    return packs.userBinder(await admin(), data.userId);
  });

/* ------------------------------------------------- finish opening later */

/** Packs you closed before seeing every card, with their saved results (same cards on replay). */
export const myUnfinishedPacks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const gifts = await import("./pack-gifts.server");
    const packs = (await gifts.unrevealedPacks(await admin(), context.userId)) as Array<{ packId: string; openedAt: string; result: Awaited<ReturnType<typeof openPackFn>> }>;
    return { packs };
  });

/** The opening reached its summary (or was skipped): the pack won't be offered again. */
export const markPackRevealed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { packId: string }) => z.object({ packId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const gifts = await import("./pack-gifts.server");
    await gifts.markRevealed(await admin(), context.userId, data.packId);
    return { ok: true };
  });

/* --------------------------------------------------------------- gift packs */

/** Your gift packs waiting to be opened. */
export const myGiftPacks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const gifts = await import("./pack-gifts.server");
    return { gifts: await gifts.myGifts(await admin(), context.userId) };
  });

/** Opens one of your gift packs. `kind` is used only when the gift lets you pick the sport. */
export const openGiftPackFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { giftId: string; kind: string | null }) => z.object({ giftId: z.string().uuid(), kind: z.enum(PACK_KINDS).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const gifts = await import("./pack-gifts.server");
    const db = await admin();
    // The gift decides the sport when it has one; work out the XP read for that sport.
    const { data: row } = await db.from("pack_gifts").select("kind").eq("id", data.giftId).eq("user_id", context.userId).maybeSingle();
    const kind = ((PACK_KINDS as readonly string[]).includes(String(row?.kind)) ? row!.kind : data.kind ?? "nba") as PackKind;
    return openAndScore(context, kind, (hold) => gifts.openGiftPack(context.userId, data.giftId, data.kind, hold));
  });

/** Site admin only: recent gifts (opened or not). */
export const adminRecentGifts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const gifts = await import("./pack-gifts.server");
    return gifts.recentGifts(await admin());
  });

/** Site admin only: give packs to one or more people. */
export const adminGiftPacks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userIds: string[]; count: number; kind: string | null; type: string; target: string; floor: string | null; allFloor: boolean; note: string }) =>
    z.object({
      userIds: z.array(z.string().uuid()).min(1).max(50),
      count: z.number().int().min(1).max(25),
      kind: z.enum(PACK_KINDS).nullable(),
      type: z.enum(PACK_TYPES),
      target: z.string().trim().max(40),
      floor: z.enum(GIFT_FLOORS).nullable(),
      allFloor: z.boolean(),
      note: z.string().trim().max(120),
    }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const gifts = await import("./pack-gifts.server");
    const packs = await import("./packs.server");
    const db = await admin();
    let kind = data.kind;
    let target = data.type === "regular" ? "" : data.target;
    let targetLabel = "";
    if (data.type === "team") {
      if (!kind) throw new Error("Pick NBA, NFL Offense or NFL Defense for a Team pack.");
      target = target.toUpperCase();
      if (!/^[A-Z0-9]{2,5}$/.test(target)) throw new Error("Pick a team.");
      targetLabel = target;
    } else if (data.type === "player") {
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(target)) throw new Error("Pick a player.");
      // His pack's sport side comes from his position (NFL: Offense or Defense).
      const probe: PackKind = kind === "nba" ? "nba" : "nfl_off";
      const info = await packs.playerPackInfo(db, null, probe, target);
      if (!info.eligible) throw new Error(`${info.name || "That player"} needs ${info.minGames} card-worthy games this season for a pack (has ${info.games}).`);
      kind = info.kind;
      targetLabel = info.name;
    }
    try {
      return await gifts.createGifts(db, context.userId, { userIds: [...new Set<string>(data.userIds)], count: data.count, kind, type: data.type, target, targetLabel, floor: data.floor, allFloor: data.allFloor, note: data.note });
    } catch (e: any) {
      const m = String(e?.message ?? "");
      throw new Error(m === "GIFTS_NOT_READY" ? "Ask Lovable to apply pending database migrations first." : m === "GIFT_NEEDS_TARGET" ? "Pick the team or player for this pack." : "Couldn't send those packs.");
    }
  });

/** Site admin only: take back a gift that hasn't been opened. */
export const adminRevokeGift = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { giftId: string }) => z.object({ giftId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const gifts = await import("./pack-gifts.server");
    const removed = await gifts.revokeGift(await admin(), data.giftId);
    if (!removed) throw new Error("That pack was already opened.");
    return { ok: true };
  });

/* ------------------------------------------------------------------ boxes */

/** Box shelf: sizes, prices, the guaranteed hit, boxes left today, and your boxes with packs in them. */
export const getBoxes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const packs = await import("./packs.server");
    const boxes = await import("./pack-boxes.server");
    const { boxesLeft } = await import("./pack-boxes");
    const db = await admin();
    const [settings, day, ready] = await Promise.all([packs.packSettings(db), packs.today(), boxes.boxesReady(db)]);
    const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    const mine = await boxes.myBoxes(context.userId, day);
    const unlimited = Boolean(isAdmin) && !settings.adminOn;
    return {
      ready,
      settings: settings.boxes,
      packPrices: settings.regular.prices,
      left: ready ? boxesLeft(settings.boxes, mine.boughtToday, unlimited) : 0,
      unlimited,
      boxes: mine.boxes,
    };
  });

export const buyBoxFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { kind: string; size: number }) => ({ kind: z.enum(PACK_KINDS).parse(d.kind), size: z.union([z.literal(10), z.literal(20)]).parse(Number(d.size)) }))
  .handler(async ({ data, context }) => {
    const boxes = await import("./pack-boxes.server");
    const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    return boxes.buyBox(context.userId, data.kind, data.size, Boolean(isAdmin));
  });

export const unsealBoxFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { boxId: string; kind?: string | null }) => z.object({ boxId: z.string().uuid(), kind: z.enum(PACK_KINDS).nullable().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const boxes = await import("./pack-boxes.server");
    await boxes.unsealBox(context.userId, data.boxId, data.kind ?? null);
    return { ok: true };
  });

/* ---------------------------------------------------------- gift boxes */

async function requireAdmin(context: { supabase: unknown; userId: string }) {
  const { data: isAdmin } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Site admin only.");
}

/** Site admin: who's in a league, plus recent gift box sends. */
export const giftBoxSetupFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string | null }) => z.object({ leagueId: z.string().uuid().nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const boxes = await import("./pack-boxes.server");
    const [members, recent] = await Promise.all([
      data.leagueId ? boxes.leagueRecipients(data.leagueId) : Promise.resolve([]),
      boxes.recentGiftBoxes(),
    ]);
    return { ready: await boxes.boxesReady(), members, recent };
  });

/** Site admin: send the same gift box to everyone in a league. */
export const sendGiftBoxesFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; size: number; luck: number; hit: string | null; note: string; includeMe: boolean }) => z.object({
    leagueId: z.string().uuid(),
    size: z.number().int().min(1).max(30),
    luck: z.number().min(1).max(10),
    hit: z.enum(GIFT_FLOORS).nullable(),
    note: z.string().max(240),
    includeMe: z.boolean(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    const boxes = await import("./pack-boxes.server");
    return boxes.sendLeagueGiftBoxes(context.userId, data);
  });

/** Your newest unseen gift box (for the "you've received a gift" pop-up), with the live set. */
export const giftBoxPopupFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const boxes = await import("./pack-boxes.server");
    const box = await boxes.unseenGiftBox(context.userId).catch(() => null);
    if (!box) return { box: null, set: null };
    const packs = await import("./packs.server");
    const db = await admin();
    const [day, sets] = await Promise.all([packs.today(), packs.loadSets(db)]);
    const { activeSet } = await import("./packs");
    return { box, set: activeSet(sets, day) ?? null };
  });

export const markGiftBoxSeenFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { boxId: string }) => z.object({ boxId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const boxes = await import("./pack-boxes.server");
    await boxes.markGiftBoxSeen(context.userId, data.boxId);
    return { ok: true };
  });
