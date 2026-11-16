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
  /** null = a gift box whose sport is picked when it's opened. */
  kind: PackKind | null;
  size: number;
  hit: GiftFloor | null;
  price: number;
  createdAt: string;
  unsealed: boolean;
  /** Unopened packs (gift ids), in order. */
  packs: string[];
  opened: number;
  /** Gift boxes: who sent it, their note, and the odds boost (1 = normal). */
  gift: { from: string; note: string; luck: number; juiced: boolean } | null;
}

/** Your boxes that still have packs in them (newest first), plus boxes bought today. */
export async function myBoxes(userId: string, day?: string): Promise<{ boxes: BoxView[]; boughtToday: number }> {
  const c = await db();
  if (!(await boxesReady(c))) return { boxes: [], boughtToday: 0 };
  const { data: rows } = await c.from("pack_boxes").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(40);
  const list = (rows ?? []) as any[];
  // Only bought boxes count toward the daily box limit (gift and launch boxes are free; same rule as pack_box_buy, 0246).
  const boughtToday = day ? list.filter((b) => String(b.day) === day && !b.gift_from && !b.launch && Number(b.price) > 0).length : 0;
  if (!list.length) return { boxes: [], boughtToday };
  const { data: gifts } = await c.from("pack_gifts").select("id, box_id, opened_at, created_at").in("box_id", list.map((b) => b.id)).order("created_at", { ascending: true });
  const byBox = new Map<string, any[]>();
  for (const g of (gifts ?? []) as any[]) byBox.set(g.box_id, [...(byBox.get(g.box_id) ?? []), g]);
  const boxes = list
    .map((b) => {
      const packs = byBox.get(b.id) ?? [];
      return {
        id: String(b.id),
        kind: (b.kind ?? null) as PackKind | null,
        size: Number(b.size),
        hit: (b.hit ?? null) as GiftFloor | null,
        price: Number(b.price),
        createdAt: String(b.created_at),
        unsealed: Boolean(b.unsealed_at),
        packs: packs.filter((g) => !g.opened_at).map((g) => String(g.id)),
        opened: packs.filter((g) => g.opened_at).length,
        gift: b.gift_from || b.launch ? { from: String(b.gift_from_name || "BB Sports"), note: String(b.note ?? ""), luck: Number(b.luck ?? 1) || 1, juiced: Boolean(b.juiced) } : null,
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

/** The shrink wrap is off: the box opens straight to its packs next time. A gift box also keeps the sport picked. */
export async function unsealBox(userId: string, boxId: string, kind?: PackKind | null) {
  const c = await db();
  if (!(await boxesReady(c))) return;
  await c.from("pack_boxes").update({ unsealed_at: new Date().toISOString() }).eq("id", boxId).eq("user_id", userId).is("unsealed_at", null);
  if (kind) await c.from("pack_boxes").update({ kind }).eq("id", boxId).eq("user_id", userId).is("kind", null);
}

/* ------------------------------------------------------------ gift boxes */

export interface GiftBoxInput {
  leagueId: string;
  size: number;
  /** Every finish above Base is this many times likelier (1–10). */
  luck: number;
  hit: GiftFloor | null;
  note: string;
  includeMe: boolean;
  /** Show that it's juiced (sticker + boost named); off keeps the boost a surprise. */
  juiced: boolean;
}

/** Everyone in a league (user ids and names), for the gift screen. */
export async function leagueRecipients(leagueId: string): Promise<Array<{ userId: string; name: string }>> {
  const c = await db();
  const { data: mem } = await c.from("league_members").select("user_id").eq("league_id", leagueId);
  const ids = [...new Set(((mem ?? []) as any[]).map((m) => String(m.user_id)).filter(Boolean))];
  if (!ids.length) return [];
  const { data: profiles } = await c.from("profiles").select("user_id, username, display_name").in("user_id", ids);
  const name = new Map(((profiles ?? []) as any[]).map((p) => [String(p.user_id), String(p.display_name || p.username || "Member")]));
  return ids.map((userId) => ({ userId, name: name.get(userId) ?? "Member" }));
}

/**
 * Site admin: the same box (size, juiced odds, guaranteed hit, note) to everyone in a
 * league. Each box's packs are gift packs with no sport — the person picks NBA, NFL
 * Offense or NFL Defense when they open the box. Regular packs only.
 */
export async function sendLeagueGiftBoxes(adminId: string, input: GiftBoxInput): Promise<{ sent: number; names: string[] }> {
  const c = await db();
  if (!(await boxesReady(c))) throw new Error("Gift boxes aren't ready yet. Publish the latest update first.");
  const size = Math.round(input.size);
  if (!(size >= 1 && size <= 30)) throw new Error("A box holds 1 to 30 packs.");
  const luck = Math.round(Math.min(10, Math.max(1, input.luck)) * 10) / 10;
  const packs = await import("./packs.server");
  const [day, sets] = await Promise.all([packs.today(), packs.loadSets(c)]);
  const { activeSet } = await import("./packs");
  const live = activeSet(sets, day);
  if (!live) throw new Error("No card set is live right now.");
  const everyone = await leagueRecipients(input.leagueId);
  const to = everyone.filter((r) => input.includeMe || r.userId !== adminId);
  if (!to.length) throw new Error("Nobody in that league to send to.");
  const { data: me } = await c.from("profiles").select("display_name, username").eq("user_id", adminId).maybeSingle();
  const fromName = String(me?.display_name || me?.username || "BB Sports").slice(0, 40);
  const note = input.note.trim().slice(0, 240);
  const hitAt = input.hit ? hitIndex(size) : -1;

  let sent = 0;
  for (const r of to) {
    const { data: box, error } = await c.from("pack_boxes").insert({
      user_id: r.userId, kind: null, size, price: 0, hit: input.hit, set_id: live.id, day,
      luck, note, gift_from: adminId, gift_from_name: fromName, league_id: input.leagueId,
      ...(input.juiced ? { juiced: true } : {}),
    }).select("id").single();
    if (error || !box) throw new Error(`Couldn't send to ${r.name}: ${error?.message ?? "unknown error"}. ${sent} sent before that.`);
    const rows = Array.from({ length: size }, (_, i) => ({
      user_id: r.userId, created_by: adminId, kind: null, pack_type: "regular", target: "", target_label: "",
      floor: i === hitAt ? input.hit : null, all_floor: false, note: "Gift box", box_id: box.id, luck,
    }));
    const { error: gErr } = await c.from("pack_gifts").insert(rows);
    if (gErr) {
      await c.from("pack_boxes").delete().eq("id", box.id);
      throw new Error(`Couldn't fill ${r.name}'s box: ${gErr.message}. ${sent} sent before that.`);
    }
    sent++;
  }
  const n = await import("./notify.server");
  await n.notify(to.map((r) => r.userId), "cards", {
    title: `${fromName} sent you a gift box`,
    body: `${size} packs${input.juiced ? (luck > 1 ? `, juiced with ${luck}× better odds` : ", juiced") : ""}${note ? `: ${note.slice(0, 90)}` : ""}. Open it in the app.`,
    path: "/cards?view=packs",
  }).catch(() => null);
  return { sent, names: to.map((r) => r.name) };
}

/** The oldest gift box you haven't seen the pop-up for (that still has packs), or null. */
export async function unseenGiftBox(userId: string): Promise<BoxView | null> {
  const c = await db();
  if (!(await boxesReady(c))) return null;
  const { data } = await c.from("pack_boxes").select("id").eq("user_id", userId).not("gift_from", "is", null).is("seen_at", null).order("created_at", { ascending: true }).limit(5);
  const ids = new Set(((data ?? []) as any[]).map((b) => String(b.id)));
  if (!ids.size) return null;
  const mine = await myBoxes(userId);
  return mine.boxes.find((b) => ids.has(b.id)) ?? null;
}

export async function markGiftBoxSeen(userId: string, boxId: string) {
  const c = await db();
  await c.from("pack_boxes").update({ seen_at: new Date().toISOString() }).eq("id", boxId).eq("user_id", userId).is("seen_at", null);
}

/** Site admin: gift boxes sent lately, grouped by send (league + time), with how many were opened. */
export async function recentGiftBoxes(limit = 200) {
  const c = await db();
  if (!(await boxesReady(c))) return [];
  const { data } = await c.from("pack_boxes").select("*").not("gift_from", "is", null).order("created_at", { ascending: false }).limit(limit);
  const groups = new Map<string, { leagueId: string | null; at: string; size: number; luck: number; hit: string | null; note: string; juiced: boolean; boxes: number; opened: number }>();
  for (const b of (data ?? []) as any[]) {
    const key = `${b.league_id ?? ""}:${String(b.created_at).slice(0, 16)}`;
    const g = groups.get(key) ?? { leagueId: b.league_id ?? null, at: String(b.created_at), size: Number(b.size), luck: Number(b.luck), hit: b.hit ?? null, note: String(b.note ?? ""), juiced: Boolean(b.juiced), boxes: 0, opened: 0 };
    g.boxes++;
    if (b.unsealed_at) g.opened++;
    groups.set(key, g);
  }
  return [...groups.values()].slice(0, 20);
}
