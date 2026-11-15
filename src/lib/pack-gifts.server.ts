/**
 * Gift packs and packs you can finish opening later (0238). Server only.
 *
 * Gifts: the site admin gives someone any pack (sport, Regular/Team/Player, an optional
 * guaranteed finish for the best card or every card). A gift is opened through openPack
 * with opts.gift, committed by pack_commit_gift, which marks it used in the same
 * transaction, so a gift can't be opened twice.
 *
 * Resume: every opened pack's result is saved to pack_opens.reveal right after it's
 * committed. Closing the opening before the summary leaves revealed_at empty, and the
 * Packs page offers to finish it, replaying the exact same result. The cards were
 * already committed, so closing never rerolls anything.
 */
import { giftPackName, isGiftFloor, PACK_KINDS, type GiftPack, type PackKind } from "./packs";
import { PACK_TYPES } from "./pack-types";
import { openPack, resumeReady } from "./packs.server";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function admin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Unfinished packs older than this are treated as seen (the Packs page stops offering them). */
export const RESUME_DAYS = 30;

function toGift(r: any): GiftPack {
  const kind = (PACK_KINDS as readonly string[]).includes(String(r.kind)) ? (r.kind as PackKind) : null;
  const type = (PACK_TYPES as readonly string[]).includes(String(r.pack_type)) ? (r.pack_type as GiftPack["type"]) : "regular";
  return {
    id: String(r.id),
    userId: String(r.user_id),
    kind,
    type,
    target: String(r.target ?? ""),
    targetLabel: String(r.target_label ?? ""),
    floor: isGiftFloor(r.floor) ? r.floor : null,
    allFloor: Boolean(r.all_floor),
    note: String(r.note ?? ""),
    createdAt: String(r.created_at ?? ""),
    openedAt: r.opened_at ? String(r.opened_at) : null,
    packId: r.pack_id ? String(r.pack_id) : null,
    luck: Math.min(10, Math.max(1, Number(r.luck ?? 1) || 1)),
  };
}

/* ------------------------------------------------------------------ gifts */

/** Someone's gift packs that haven't been opened yet, oldest first. */
export async function myGifts(db: any, userId: string): Promise<GiftPack[]> {
  if (!(await resumeReady(db))) return [];
  // Box packs live in their box, not in the gift list (box_id exists once 0240 is applied).
  const { boxesReady } = await import("./pack-boxes.server");
  const boxed = await boxesReady(db).catch(() => false);
  let q = db.from("pack_gifts").select("*").eq("user_id", userId).is("opened_at", null);
  if (boxed) q = q.is("box_id", null);
  const { data, error } = await q.order("created_at", { ascending: true }).limit(100);
  if (error) return [];
  return ((data ?? []) as any[]).map(toGift);
}

export interface NewGift {
  userIds: string[];
  count: number;
  kind: PackKind | null;
  type: GiftPack["type"];
  target: string;
  targetLabel: string;
  floor: GiftPack["floor"];
  allFloor: boolean;
  note: string;
}

/** Site admin: give packs. Each person gets `count` packs and one notification. */
export async function createGifts(db: any, adminId: string, g: NewGift): Promise<{ created: number }> {
  if (!(await resumeReady(db))) throw new Error("GIFTS_NOT_READY");
  if (g.type !== "regular" && (!g.target || !g.kind)) throw new Error("GIFT_NEEDS_TARGET");
  const rows = g.userIds.flatMap((userId) => Array.from({ length: g.count }, () => ({
    user_id: userId,
    created_by: adminId,
    kind: g.kind,
    pack_type: g.type,
    target: g.type === "regular" ? "" : g.target,
    target_label: g.type === "regular" ? "" : g.targetLabel.slice(0, 60),
    floor: g.floor,
    all_floor: Boolean(g.floor) && g.allFloor,
    note: g.note.slice(0, 120),
  })));
  const { error } = await db.from("pack_gifts").insert(rows);
  if (error) throw new Error(error.message);
  const name = giftPackName({ floor: g.floor, allFloor: g.allFloor, type: g.type, targetLabel: g.targetLabel });
  const n = await import("./notify.server");
  const title = g.count > 1 ? `${g.count} gift packs are waiting` : "A gift pack is waiting";
  const body = `${g.count > 1 ? `${g.count}× ` : ""}${name} from BB Sports${g.note ? `: ${g.note.slice(0, 80)}` : ""}. Open it on the Packs page.`;
  await n.notify(g.userIds, "cards", { title, body, path: "/cards?view=packs" }).catch(() => null);
  return { created: rows.length };
}

/** Site admin: the latest gifts (opened or not), with who they went to. */
export async function recentGifts(db: any, limit = 80) {
  if (!(await resumeReady(db))) return { ready: false, gifts: [] as Array<GiftPack & { username: string; displayName: string }> };
  const { data, error } = await db.from("pack_gifts").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) return { ready: false, gifts: [] };
  const gifts = ((data ?? []) as any[]).map(toGift);
  const ids = [...new Set(gifts.map((x) => x.userId))];
  const { data: profiles } = ids.length ? await db.from("profiles").select("user_id, username, display_name").in("user_id", ids) : { data: [] };
  const prof = new Map(((profiles ?? []) as any[]).map((p) => [String(p.user_id), p]));
  return { ready: true, gifts: gifts.map((x) => ({ ...x, username: String(prof.get(x.userId)?.username ?? ""), displayName: String(prof.get(x.userId)?.display_name ?? "") })) };
}

/** Site admin: take back a gift nobody opened yet. */
export async function revokeGift(db: any, giftId: string): Promise<boolean> {
  const { data, error } = await db.from("pack_gifts").delete().eq("id", giftId).is("opened_at", null).select("id");
  if (error) throw new Error(error.message);
  return ((data ?? []) as any[]).length > 0;
}

/** Opens one of your gift packs. A gift without a sport opens in the sport you picked. */
export async function openGiftPack(userId: string, giftId: string, kind: PackKind | null, hold?: Promise<unknown>) {
  const db = await admin();
  if (!(await resumeReady(db))) throw new Error("GIFTS_NOT_READY");
  const { data, error } = await db.from("pack_gifts").select("*").eq("id", giftId).maybeSingle();
  if (error || !data) throw new Error("NO_GIFT_PACK");
  const gift = toGift(data);
  if (gift.userId !== userId) throw new Error("NO_GIFT_PACK");
  if (gift.openedAt) throw new Error("GIFT_PACK_USED");
  const k = gift.kind ?? kind;
  if (!k) throw new Error("PICK_GIFT_SPORT");
  return openPack(userId, k, true, { gift, hold });
}

/* ----------------------------------------------------------------- resume */

/** Saves what the opening showed, so a closed pack replays exactly. Best effort. */
export async function saveReveal(db: any, userId: string, packId: string | null | undefined, result: unknown) {
  if (!packId || !(await resumeReady(db))) return;
  await db.from("pack_opens").update({ reveal: result }).eq("id", packId).eq("user_id", userId);
}

/** The reveal reached the summary (or was skipped): the pack is done. */
export async function markRevealed(db: any, userId: string, packId: string): Promise<void> {
  if (!(await resumeReady(db))) return;
  await db.from("pack_opens").update({ revealed_at: new Date().toISOString() }).eq("id", packId).eq("user_id", userId).is("revealed_at", null);
}

/** Packs you closed before seeing every card, oldest first, with their saved results. */
export async function unrevealedPacks(db: any, userId: string): Promise<Array<{ packId: string; openedAt: string; result: any }>> {
  if (!(await resumeReady(db))) return [];
  const since = new Date(Date.now() - RESUME_DAYS * 86_400_000).toISOString();
  const { data, error } = await db.from("pack_opens").select("id, reveal, created_at")
    .eq("user_id", userId).is("revealed_at", null).not("reveal", "is", null).gte("created_at", since)
    .order("created_at", { ascending: true }).limit(10);
  if (error) return [];
  return ((data ?? []) as any[])
    .filter((r) => r.reveal && typeof r.reveal === "object" && Array.isArray(r.reveal.cards) && r.reveal.set)
    .map((r) => ({ packId: String(r.id), openedAt: String(r.created_at), result: r.reveal }));
}
