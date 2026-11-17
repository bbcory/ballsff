/**
 * Launch pop-ups — server I/O. Rules in launches.ts. The free box is a pack_boxes
 * row like a gift box (price 0, no sport until it's opened, "BB Sports" as sender)
 * tagged with the launch id; the unique (user_id, launch) index from 0247 stops a
 * second claim. Its packs are pack_gifts rows, opened through openGiftPack like
 * every other box pack.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { LAUNCHES, normalizeLaunch, type LaunchDef, type LaunchSettings } from "./launches";
import type { BoxView } from "./pack-boxes.server";
import type { CardSetInfo } from "./packs";

/* eslint-disable @typescript-eslint/no-explicit-any */

const KEY = "launch_popup";
const db = async (): Promise<any> => supabaseAdmin;

export async function readLaunch(c?: any): Promise<LaunchSettings> {
  const conn = c ?? (await db());
  const { data } = await conn.from("site_settings").select("value").eq("key", KEY).maybeSingle();
  return normalizeLaunch(data?.value);
}

export async function writeLaunch(next: LaunchSettings): Promise<LaunchSettings> {
  const c = await db();
  const prev = await readLaunch(c);
  const value: LaunchSettings = { ...next, liveSince: next.live ? (prev.live ? prev.liveSince : new Date().toISOString()) : prev.liveSince };
  const { error } = await c.from("site_settings").upsert({ key: KEY, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
  if (error) throw new Error(`Couldn't save: ${error.message}`);
  return value;
}

let ready: boolean | null = null;
/** True once 0247 is applied (pack_boxes.launch exists). Rechecked until it is. */
export async function launchReady(c?: any): Promise<boolean> {
  if (ready) return true;
  const conn = c ?? (await db());
  const { error } = await conn.from("pack_boxes").select("launch").limit(1);
  ready = !error;
  return ready;
}

export interface MyLaunch {
  launch: (Pick<LaunchDef, "id" | "name" | "where"> & { live: boolean; boxSize: number }) | null;
  /** Already claimed (or no box to claim). */
  claimed: boolean;
  /** The claimed box, while it still has packs in it. */
  box: BoxView | null;
  set: CardSetInfo | null;
  /** Free Player Cards this person still has (the first, plus the Cards 3.0 launch's second once it's gone live). */
  freeCards: number;
}

/** Free Player Cards left: same rule as card_buy (0250) and cards.functions settingsFor. */
async function freeCardsLeft(c: any, userId: string, s: LaunchSettings): Promise<number> {
  const { data } = await c.from("card_settings").select("*").eq("user_id", userId).maybeSingle();
  const bonusLive = s.id === "cards3" && Boolean(s.liveSince);
  const first = data?.free_card_used ? 0 : 1;
  const bonus = bonusLive && (!data || data.bonus_free_used === false) ? 1 : 0;
  return first + bonus;
}

async function liveSet(c: any): Promise<CardSetInfo | null> {
  const packs = await import("./packs.server");
  const { activeSet } = await import("./packs");
  const [day, sets] = await Promise.all([packs.today(), packs.loadSets(c)]);
  return activeSet(sets, day) ?? null;
}

async function claimedBox(c: any, userId: string, launchId: string): Promise<{ id: string } | null> {
  const { data } = await c.from("pack_boxes").select("id").eq("user_id", userId).eq("launch", launchId).maybeSingle();
  return data ? { id: String(data.id) } : null;
}

/** The launch this person should see (live, or for the admin a preview), and whether they've claimed its box. */
export async function myLaunch(userId: string, isAdmin: boolean): Promise<MyLaunch> {
  const c = await db();
  const s = await readLaunch(c);
  const none: MyLaunch = { launch: null, claimed: false, box: null, set: null, freeCards: 0 };
  if (!s.id || !(s.live || isAdmin)) return none;
  const def = LAUNCHES[s.id];
  const ok = await launchReady(c);
  const row = ok ? await claimedBox(c, userId, def.id) : null;
  const [set, freeCards] = await Promise.all([liveSet(c), freeCardsLeft(c, userId, s).catch(() => 0)]);
  let box: BoxView | null = null;
  if (row) {
    const boxes = await import("./pack-boxes.server");
    box = (await boxes.myBoxes(userId)).boxes.find((b) => b.id === row.id) ?? null;
  }
  return {
    launch: { id: def.id, name: def.name, where: def.where, live: s.live, boxSize: ok && set ? s.boxSize : 0 },
    claimed: Boolean(row) || s.boxSize <= 0 || !ok || !set,
    box,
    set,
    freeCards,
  };
}

/** Claim the launch box. Safe to call twice: the second call returns the box from the first. */
export async function claimLaunchBox(userId: string, isAdmin: boolean): Promise<{ box: BoxView | null; set: CardSetInfo | null; already: boolean }> {
  const c = await db();
  const s = await readLaunch(c);
  if (!s.id || !(s.live || isAdmin)) throw new Error("This gift isn't available right now.");
  if (s.boxSize <= 0) throw new Error("This launch doesn't come with a box.");
  if (!(await launchReady(c))) throw new Error("Gift boxes aren't ready yet. Try again after the next update.");
  const def = LAUNCHES[s.id];
  const set = await liveSet(c);
  if (!set) throw new Error("No card set is live right now, so there's nothing to fill the box with yet.");
  const boxes = await import("./pack-boxes.server");
  const find = async () => { const row = await claimedBox(c, userId, def.id); return row ? (await boxes.myBoxes(userId)).boxes.find((b) => b.id === row.id) ?? null : null; };

  const already = await claimedBox(c, userId, def.id);
  if (already) return { box: await find(), set, already: true };

  const packs = await import("./packs.server");
  const day = await packs.today();
  const size = s.boxSize;
  // seen_at is set now: the launch pop-up is this box's pop-up, so the "you've received a gift" one stays away.
  const { data: box, error } = await c.from("pack_boxes").insert({
    user_id: userId, kind: null, size, price: 0, hit: null, set_id: set.id, day,
    luck: 1, note: def.note, gift_from_name: "BB Sports", launch: def.id, seen_at: new Date().toISOString(),
  }).select("id").single();
  if (error || !box) {
    // A second tap that lost the race: the first one made the box.
    if (String(error?.code) === "23505" || /duplicate|unique/i.test(String(error?.message))) return { box: await find(), set, already: true };
    throw new Error("Couldn't make your box. Try again.");
  }
  const rows = Array.from({ length: size }, (_, i) => ({
    user_id: userId, created_by: null, kind: null, pack_type: "regular", target: "", target_label: "",
    floor: null, all_floor: false, note: def.note, box_id: box.id, luck: 1,
    created_at: new Date(Date.now() + i).toISOString(),
  }));
  const { error: gErr } = await c.from("pack_gifts").insert(rows);
  if (gErr) {
    await c.from("pack_boxes").delete().eq("id", box.id);
    throw new Error("Couldn't fill your box. Try again.");
  }
  return { box: await find(), set, already: false };
}

/** Site admin: settings, and how many people have claimed this launch's box. */
export async function launchAdmin(): Promise<{ settings: LaunchSettings; ready: boolean; claims: number; setLive: boolean }> {
  const c = await db();
  const [settings, ok, set] = await Promise.all([readLaunch(c), launchReady(c), liveSet(c)]);
  let claims = 0;
  if (ok && settings.id) {
    const { count } = await c.from("pack_boxes").select("id", { count: "exact", head: true }).eq("launch", settings.id);
    claims = count ?? 0;
  }
  return { settings, ready: ok, claims, setLive: Boolean(set) };
}
