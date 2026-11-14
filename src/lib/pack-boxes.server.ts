/**
 * Pack boxes — server I/O. Rules in pack-boxes.ts; buying runs pack_box_buy
 * (migration 0240), which charges and creates the box's packs in one transaction.
 * A box's packs are pack_gifts rows with box_id, opened via openGiftPack.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { boxesLeft, hitIndex, type BoxSize } from "./pack-boxes";
import type { GiftFloor, PackKind } from "./packs";

async function db(): Promise<any> {
  return supabaseAdmin;
}

let ready: boolean | null = null;
/** True once migration 0240 is applied (pack_boxes exists). Rechecked until it is. */
export async function boxesReady(conn?: any): Promise<boolean> {
  if (ready) return true;
  const c = conn ?? (await db());
  const { error } = await c.from("pack_boxes").select("id").limit(1);
  ready = !error;
  return ready;
}

export interface BoxView {
  id: string;
  kind: PackKind;
  size: number;
  hit: GiftFloor;
  price: number;
  createdAt: string;
  unsealed: boolean;
  /** Unopened packs (gift ids), in order. */
  packs: string[];
  opened: number;
}

/** Your boxes that still have packs in them (newest first), plus boxes bought today. */
export async function myBoxes(userId: string, day?: string): Promise<{ boxes: BoxView[]; boughtToday: number }> {
  const c = await db();
  if (!(await boxesReady(c))) return { boxes: [], boughtToday: 0 };
  const { data: rows } = await c.from("pack_boxes").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(40);
  const list = (rows ?? []) as any[];
  const boughtToday = day ? list.filter((b) => String(b.day) === day).length : 0;
  if (!list.length) return { boxes: [], boughtToday };
  const { data: gifts } = await c.from("pack_gifts").select("id, box_id, opened_at, created_at").in("box_id", list.map((b) => b.id)).order("created_at", { ascending: true });
  const byBox = new Map<string, any[]>();
  for (const g of (gifts ?? []) as any[]) byBox.set(g.box_id, [...(byBox.get(g.box_id) ?? []), g]);
  const boxes = list
    .map((b) => {
      const packs = byBox.get(b.id) ?? [];
      return {
        id: String(b.id),
        kind: b.kind as PackKind,
        size: Number(b.size),
        hit: b.hit as GiftFloor,
        price: Number(b.price),
        createdAt: String(b.created_at),
        unsealed: Boolean(b.unsealed_at),
        packs: packs.filter((g) => !g.opened_at).map((g) => String(g.id)),
        opened: packs.filter((g) => g.opened_at).length,
      };
    })
    .filter((b) => b.packs.length > 0);
  return { boxes, boughtToday };
}

/** Buy a box. Errors are plain sentences for the screen. */
export async function buyBox(userId: string, kind: PackKind, size: BoxSize, isAdmin: boolean): Promise<{ boxId: string; balance: number }> {
  const c = await db();
  if (!(await boxesReady(c))) throw new Error("Boxes aren't open yet. Try again after the next update.");
  const packs = await import("./packs.server");
  const [settings, day, sets] = await Promise.all([packs.packSettings(c), packs.today(), packs.loadSets(c)]);
  const { activeSet } = await import("./packs");
  const live = activeSet(sets, day);
  if (!live) throw new Error("No set is live right now.");
  const cfg = settings.boxes;
  const s = cfg.sizes[size];
  if (!cfg.enabled || !s?.enabled) throw new Error("That box isn't available right now.");
  const unlimited = isAdmin && !settings.adminOn;
  const mine = await myBoxes(userId, day);
  if (boxesLeft(cfg, mine.boughtToday, unlimited) <= 0) throw new Error(`You've bought ${cfg.perDay === 1 ? "today's box" : `all ${cfg.perDay} boxes for today`}. More tomorrow.`);
  const { data, error } = await c.rpc("pack_box_buy", {
    _uid: userId,
    _kind: kind,
    _size: size,
    _price: s.prices[kind],
    _hit: s.hit,
    _hit_index: hitIndex(size),
    _set: live.id,
    _day: day,
    _per_day: unlimited ? null : cfg.perDay,
  });
  if (error) {
    const m = String(error.message ?? "");
    if (m.includes("NOT_ENOUGH_POINTS")) throw new Error("Not enough BB Points for this box.");
    if (m.includes("BOX_LIMIT")) throw new Error("You've hit today's box limit. More tomorrow.");
    throw new Error("Couldn't buy the box. Your points weren't spent.");
  }
  return { boxId: String(data.box_id), balance: Number(data.balance ?? 0) };
}

/** The shrink wrap is off: the box opens straight to its packs next time. */
export async function unsealBox(userId: string, boxId: string) {
  const c = await db();
  if (!(await boxesReady(c))) return;
  await c.from("pack_boxes").update({ unsealed_at: new Date().toISOString() }).eq("id", boxId).eq("user_id", userId).is("unsealed_at", null);
}
