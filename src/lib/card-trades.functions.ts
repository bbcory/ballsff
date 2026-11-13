/**
 * Card trading: client → server bridge (Zod-validated). Logic in card-trades.server.ts,
 * rules in card-trade.ts, swaps in the 0231 SQL functions. Cards have no cash value;
 * BB Points are never part of a trade.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CARD_SPORTS } from "./cards";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
const server = () => import("./card-trades.server");

async function isAdmin(context: any): Promise<boolean> {
  const { data } = await (context.supabase as any).rpc("has_role", { _user_id: context.userId, _role: "admin" });
  return Boolean(data);
}
async function requireAdmin(context: any) {
  if (!(await isAdmin(context))) throw new Error("Site admin only.");
}

const uuid = z.string().uuid();
const ids = z.array(uuid).max(40);
const athlete = z.string().regex(/^[0-9A-Za-z_-]{1,40}$/);
const sport = z.enum(CARD_SPORTS);

export const getTradeCenter = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = await server();
    const db = await admin();
    const [center, admin_] = await Promise.all([s.tradeCenter(db, context.userId), isAdmin(context)]);
    return { ...center, isAdmin: admin_ };
  });

export const getTradeBadge = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => (await server()).tradeBadge(await admin(), context.userId));

export const getTradeDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { tradeId: string }) => z.object({ tradeId: uuid }).parse(d))
  .handler(async ({ data, context }) => (await server()).tradeDetail(await admin(), context.userId, data.tradeId, await isAdmin(context)));

export const getTradeBuilder = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { partnerId: string }) => z.object({ partnerId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    if (data.partnerId === context.userId) throw new Error("You can't trade with yourself.");
    return (await server()).builderData(await admin(), context.userId, data.partnerId);
  });

export const searchTradePartners = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { q: string }) => z.object({ q: z.string().trim().min(1).max(40) }).parse(d))
  .handler(async ({ data, context }) => (await server()).searchPartners(await admin(), context.userId, data.q));

/** Who has these freshly pulled cards on their wishlist. */
export const getCardWanters = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { cards: Array<{ printId: string; sport: string; athleteId: string }> }) =>
    z.object({ cards: z.array(z.object({ printId: uuid, sport, athleteId: athlete })).max(8) }).parse(d))
  .handler(async ({ data, context }) => (await server()).wantersFor(await admin(), context.userId, data.cards));

export const sendCardTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { toUser: string; give: string[]; get: string[]; note?: string; parentId?: string | null; listingId?: string | null }) =>
    z.object({
      toUser: uuid,
      give: ids,
      get: ids,
      note: z.string().max(280).default(""),
      parentId: uuid.nullable().optional(),
      listingId: uuid.nullable().optional(),
    }).parse(d))
  .handler(async ({ data, context }) => (await server()).createTrade(await admin(), context.userId, { ...data, note: data.note ?? "" }));

export const answerCardTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { tradeId: string; action: "accept" | "decline" | "cancel" }) =>
    z.object({ tradeId: uuid, action: z.enum(["accept", "decline", "cancel"]) }).parse(d))
  .handler(async ({ data, context }) => (await server()).respondTrade(await admin(), context.userId, data.tradeId, data.action));

export const recycleSetCards = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { cardIds: string[] }) => z.object({ cardIds: z.array(uuid).min(1).max(500) }).parse(d))
  .handler(async ({ data, context }) => (await server()).recycleCards(await admin(), context.userId, data.cardIds));

export const recycleAllSpares = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => (await server()).recycleAllSpares(await admin(), context.userId));

export const lockMomentCard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { cardId: string }) => z.object({ cardId: uuid }).parse(d))
  .handler(async ({ data, context }) => (await server()).lockMoment(await admin(), context.userId, data.cardId));

export const setTradeBlock = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { cardIds: string[]; on: boolean }) => z.object({ cardIds: z.array(uuid).min(1).max(200), on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => (await server()).setOnBlock(await admin(), context.userId, data.cardIds, data.on));

export const addToWishlist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; athleteId: string; name: string; printId?: string | null }) =>
    z.object({ sport, athleteId: athlete, name: z.string().max(80).default(""), printId: uuid.nullable().optional() }).parse(d))
  .handler(async ({ data, context }) => (await server()).addWish(await admin(), context.userId, { sport: data.sport, athleteId: data.athleteId, name: data.name ?? "", printId: data.printId ?? null }));

export const removeFromWishlist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => (await server()).removeWish(await admin(), context.userId, data.id));

export const postTradeListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { cardIds: string[]; note?: string; wants?: Array<{ sport: string; athleteId: string; name: string }> }) =>
    z.object({
      cardIds: ids.min(1),
      note: z.string().max(280).default(""),
      wants: z.array(z.object({ sport, athleteId: athlete, name: z.string().max(80) })).max(10).default([]),
    }).parse(d))
  .handler(async ({ data, context }) => (await server()).createListing(await admin(), context.userId, { cardIds: data.cardIds, note: data.note ?? "", wants: data.wants ?? [] }));

export const closeTradeListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data, context }) => (await server()).closeListing(await admin(), context.userId, data.id));

/* ------------------------------------------------------------------ admin */

export const getTradeAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const s = await server();
    const db = await admin();
    const [settings, log] = await Promise.all([s.tradeSettings(db), s.adminTradeLog(db)]);
    return { settings, log };
  });

export const saveTradeSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: Record<string, unknown>) => z.record(z.string(), z.unknown()).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    return (await server()).saveTradeSettings(await admin(), data);
  });

export const reverseCardTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { tradeId: string }) => z.object({ tradeId: uuid }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAdmin(context);
    return (await server()).reverseTrade(await admin(), context.userId, data.tradeId);
  });
