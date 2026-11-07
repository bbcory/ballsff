/**
 * Bank server functions: the shop, what you own, and cosmetic lookups.
 * Everything here is permanent once bought — nothing expires, nothing is
 * league-limited, and nothing changes a fantasy or Predict outcome.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface ShopItemRow {
  id: string;
  name: string;
  blurb: string;
  kind: string;
  cost: number;
  payload: any;
  owned: boolean;
  equipped: boolean;
  rarity: string;
  isNew: boolean;
  /** BB Level that unlocks this item (level rewards are never sold). */
  level?: number | null;
}

export interface Showcase {
  hideBank: boolean;
  frame: string | null;
  title: string | null;
  banner: string | null;
  ticket: string | null;
  bubble: string | null;
}

function showcaseShape(row: any): Showcase {
  return {
    hideBank: Boolean(row?.hide_bank),
    frame: row?.equipped_frame ?? null,
    title: row?.equipped_title ?? null,
    banner: row?.equipped_banner ?? null,
    ticket: row?.equipped_ticket ?? null,
    bubble: row?.equipped_bubble ?? null,
  };
}

export const getBank = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();

    const [{ data: items }, { data: inv }, { data: sc }, { data: w }] = await Promise.all([
      db.from("shop_items").select("*").eq("active", true).order("sort", { ascending: true }),
      db.from("user_inventory").select("item_id, equipped, expires_at").eq("user_id", context.userId),
      db.from("user_showcase").select("*").eq("user_id", context.userId).maybeSingle(),
      db.rpc("predict_wallet", { _uid: context.userId }),
    ]);

    const showcase = showcaseShape(sc);
    // Level rewards are never sold (inactive), but owners still see and equip them.
    const activeIds = new Set((items ?? []).map((it: any) => it.id));
    const ownedHidden = (inv ?? []).map((i: any) => i.item_id).filter((id: string) => !activeIds.has(id));
    const { data: levelItems } = ownedHidden.length
      ? await db.from("shop_items").select("*").in("id", ownedHidden)
      : { data: [] as any[] };
    const rows: ShopItemRow[] = [...(items ?? []), ...(levelItems ?? [])].map((it: any) => {
      const owned = (inv ?? []).find((i: any) => i.item_id === it.id);
      const equipped =
        (it.kind === "frame" && showcase.frame === it.id) ||
        (it.kind === "title" && showcase.title === it.id) ||
        (it.kind === "banner" && showcase.banner === it.id) ||
        (it.kind === "ticket" && showcase.ticket === it.id) ||
        (it.kind === "bubble" && showcase.bubble === it.id) ||
        (it.kind === "toggle" && showcase.hideBank);
      return {
        id: it.id,
        name: it.name,
        blurb: it.blurb,
        kind: it.kind,
        cost: Number(it.cost ?? 0),
        payload: (it.payload ?? {}) as any,
        owned: Boolean(owned),
        equipped,
        rarity: String(it.rarity ?? "common"),
        isNew: Boolean(it.is_new),
        level: Number(it.payload?.level ?? 0) || null,
      };
    });

    return {
      items: rows,
      showcase,
      balance: Number((w as any)?.balance ?? 0),
      lifetimeEarned: Number((w as any)?.lifetime_earned ?? 0),
      ageAck: Boolean((w as any)?.age_ack),
    };
  });

export const buyItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { itemId: string }) => d)
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: res, error } = await db.rpc("shop_buy", {
      _uid: context.userId,
      _item: data.itemId,
    });
    if (error) {
      const msg = String(error.message);
      if (msg.includes("SOLD_OUT")) throw new Error("That one's gone.");
      if (msg.includes("ALREADY_OWNED")) throw new Error("You already own that.");
      if (msg.includes("NEEDS_LEAGUE")) throw new Error("Join a league first.");
      if (msg.includes("NOT_ENOUGH_POINTS")) throw new Error("Not enough points yet.");
      throw new Error("Couldn't complete that.");
    }
    return { equipped: Boolean((res as any)?.equipped) };
  });

export const equipItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { itemId: string; on: boolean }) => d)
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { error } = await db.rpc("shop_equip", { _uid: context.userId, _item: data.itemId, _on: data.on });
    if (error) throw new Error("Couldn't equip that.");
    return { ok: true };
  });

/** Cosmetics for a set of users, for standings rows and profiles. */
export const getShowcases = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userIds: string[] }) => d)
  .handler(async ({ data }) => {
    if (!data.userIds.length) return {} as Record<string, Showcase>;
    const db = await admin();
    const { data: rows } = await db.from("user_showcase").select("*").in("user_id", data.userIds.slice(0, 50));
    const out: Record<string, Showcase> = {};
    for (const r of (rows ?? []) as any[]) out[r.user_id] = showcaseShape(r);
    return out;
  });
