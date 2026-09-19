/**
 * Bank server functions: the shop, what you own, and the league flex boards.
 * Nothing here can change a fantasy or Predict outcome — cosmetics only.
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
  limitScope: string;
  limitCount: number;
  duration: string;
  seasonKey: string;
  payload: any;
  owned: boolean;
  equipped: boolean;
  expiresAt: string | null;
  soldOut: boolean;
  left: number | null;
}

export interface Showcase {
  hideBank: boolean;
  frame: string | null;
  title: string | null;
  banner: string | null;
  ticket: string | null;
  titleExpires: string | null;
}

function showcaseShape(row: any): Showcase {
  return {
    hideBank: Boolean(row?.hide_bank),
    frame: row?.equipped_frame ?? null,
    title: row?.equipped_title ?? null,
    banner: row?.equipped_banner ?? null,
    ticket: row?.equipped_ticket ?? null,
    titleExpires: row?.title_expires_at ?? null,
  };
}

async function mainLeague(db: any, userId: string): Promise<string | null> {
  const { data } = await db
    .from("league_members")
    .select("league_id, leagues!inner(id, is_test_league)")
    .eq("user_id", userId)
    .limit(10);
  const rows = (data ?? []) as any[];
  const real = rows.find((r) => !r.leagues?.is_test_league) ?? rows[0];
  return real?.league_id ?? null;
}

export const getBank = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    await db.rpc("expire_titles");

    const leagueId = await mainLeague(db, context.userId);
    const { data: weekKey } = await db.rpc("bb_week_key");

    const [{ data: items }, { data: inv }, { data: sc }, { data: w }, { data: limits }] = await Promise.all([
      db.from("shop_items").select("*").eq("active", true).order("sort", { ascending: true }),
      db.from("user_inventory").select("item_id, equipped, expires_at").eq("user_id", context.userId),
      db.from("user_showcase").select("*").eq("user_id", context.userId).maybeSingle(),
      db.rpc("predict_wallet", { _uid: context.userId }),
      leagueId
        ? db.from("league_week_limits").select("item_id, sold_count").eq("league_id", leagueId).eq("week_key", String(weekKey))
        : Promise.resolve({ data: [] as any[] }),
    ]);

    const showcase = showcaseShape(sc);
    const rows: ShopItemRow[] = (items ?? []).map((it: any) => {
      const owned = (inv ?? []).find((i: any) => i.item_id === it.id);
      const sold = (limits ?? []).find((l: any) => l.item_id === it.id)?.sold_count ?? 0;
      const left = it.limit_scope === "league_week" ? Math.max(0, it.limit_count - sold) : null;
      const equipped =
        (it.kind === "frame" && showcase.frame === it.id) ||
        (it.kind === "title" && showcase.title === it.id) ||
        (it.kind === "banner" && showcase.banner === it.id) ||
        (it.kind === "ticket" && showcase.ticket === it.id) ||
        (it.kind === "toggle" && showcase.hideBank);
      return {
        id: it.id,
        name: it.name,
        blurb: it.blurb,
        kind: it.kind,
        cost: Number(it.cost ?? 0),
        limitScope: it.limit_scope,
        limitCount: Number(it.limit_count ?? 0),
        duration: it.duration,
        seasonKey: it.season_key,
        payload: (it.payload ?? {}) as any,
        owned: Boolean(owned),
        equipped,
        expiresAt: owned?.expires_at ?? null,
        soldOut: left !== null && left <= 0,
        left,
      };
    });

    return {
      items: rows,
      showcase,
      leagueId,
      weekKey: String(weekKey ?? ""),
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
    const leagueId = await mainLeague(db, context.userId);
    const { data: res, error } = await db.rpc("shop_buy", {
      _uid: context.userId,
      _item: data.itemId,
      ...(leagueId ? { _league: leagueId } : {}),
    });
    if (error) {
      const msg = String(error.message);
      if (msg.includes("SOLD_OUT")) throw new Error("Gone for this week in your league.");
      if (msg.includes("ALREADY_OWNED")) throw new Error("You already own that.");
      if (msg.includes("NEEDS_LEAGUE")) throw new Error("Titles need a league. Join one first.");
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

export interface FlexRow {
  userId: string;
  name: string;
  bank: number | null;
  net7: number;
  title: string | null;
  frame: string | null;
  crown: boolean;
  me: boolean;
}

export const getFlexBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { scope: "league" | "global" }) => d)
  .handler(async ({ data, context }): Promise<FlexRow[]> => {
    const db = await admin();
    const leagueId = await mainLeague(db, context.userId);

    let ids: string[] = [];
    if (data.scope === "league" && leagueId) {
      const { data: members } = await db.from("league_members").select("user_id").eq("league_id", leagueId);
      ids = (members ?? []).map((m: any) => m.user_id);
    }

    let walletQuery = db.from("predict_wallets").select("user_id, balance").order("balance", { ascending: false }).limit(50);
    if (ids.length) walletQuery = walletQuery.in("user_id", ids);
    const { data: wallets } = await walletQuery;
    const userIds = (wallets ?? []).map((w: any) => w.user_id);
    if (!userIds.length) return [];

    const since = new Date(Date.now() - 7 * 86400_000).toISOString();
    const [{ data: profiles }, { data: showcases }, { data: ledger }, { data: crown }, { data: weekKey }] =
      await Promise.all([
        db.from("profiles").select("user_id, username, display_name").in("user_id", userIds),
        db.from("user_showcase").select("*").in("user_id", userIds),
        db.from("predict_ledger").select("user_id, amount").in("user_id", userIds).gte("created_at", since).limit(5000),
        leagueId
          ? db.from("league_crowns").select("user_ids, week_key").eq("league_id", leagueId).order("snapped_at", { ascending: false }).limit(1)
          : Promise.resolve({ data: [] as any[] }),
        db.rpc("bb_week_key"),
      ]);
    void weekKey;

    const net = new Map<string, number>();
    for (const l of (ledger ?? []) as any[]) net.set(l.user_id, (net.get(l.user_id) ?? 0) + Number(l.amount ?? 0));
    const crowned: string[] = ((crown ?? [])[0] as any)?.user_ids ?? [];

    return (wallets ?? []).map((w: any) => {
      const p = (profiles ?? []).find((x: any) => x.user_id === w.user_id);
      const sc = (showcases ?? []).find((x: any) => x.user_id === w.user_id);
      const hidden = Boolean(sc?.hide_bank) && w.user_id !== context.userId;
      return {
        userId: w.user_id,
        name: p?.display_name || p?.username || "Player",
        bank: hidden ? null : Number(w.balance ?? 0),
        net7: net.get(w.user_id) ?? 0,
        title: sc?.equipped_title ?? null,
        frame: sc?.equipped_frame ?? null,
        crown: crowned.includes(w.user_id),
        me: w.user_id === context.userId,
      };
    });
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
