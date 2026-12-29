/**
 * The City with a friend (BB Players/CITY-FRIENDS.md, step 1): two phones walk Coral Street and see each other. The room is Park's own
 * (room.ts: make a code, the friend types it), the walking goes phone to phone on a channel of its own, nothing is stored anywhere.
 * Pure. Everything here goes over TEST channels only.
 */
import { readOutfit, type Outfit } from "@/components/park/clothes/wear";
import type { RoomState } from "./room";
import type { Wire } from "./types";

/** The switch. Off: no button anywhere, and nothing of this is fetched. On: still only the site admin sees it. */
export const CITY_FRIENDS = { on: false };
/** (On this PC, ?friends=1 shows it early; that is not in the app people get.) */
export const friendsOn = (siteAdmin: boolean, search = "", dev = false, on: boolean = CITY_FRIENDS.on): boolean =>
  (dev && new URLSearchParams(search).get("friends") === "1") || (on && siteAdmin);

/** The same wire with every channel renamed, so that a test never meets a real room: a Park code typed here finds nothing, and the other way round. */
export function testWire<W extends Wire & { close: () => void }>(wire: W): Wire & { close: () => void } {
  const at = (channel: string) => `city-test-${channel}`;
  return {
    join: (c, hear) => wire.join(at(c), hear),
    leave: (c) => wire.leave(at(c)),
    send: (c, m) => wire.send(at(c), m),
    up: (c) => wire.up?.(at(c)) ?? true,
    close: () => wire.close(),
  };
}
export const legsChannel = (code: string) => `legs-${code}`;

/** What a friend's phone says of itself. */
export interface Them {
  ht: number;
  wt: number;
  num: string;
  wear: Outfit;
}
const within = (v: unknown, low: number, high: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : or);
/** Heard from another phone, so taken only as far as it makes sense; clothes through the closet's own reader. Null: not somebody. */
export function cleanThem(said: unknown): { w: number; you: Them } | null {
  const { w, you } = (said ?? {}) as { w?: unknown; you?: Record<string, unknown> };
  if ((w !== 1 && w !== 2) || !you || typeof you !== "object") return null;
  let wear: Outfit | undefined;
  try {
    wear = readOutfit(JSON.stringify(you["wear"]));
  } catch {
    return null;
  }
  if (!wear) return null;
  const num = typeof you["num"] === "string" && /^\d{1,2}$/.test(you["num"]) ? you["num"] : "7";
  return { w, you: { ht: within(you["ht"], 66, 90, 78), wt: within(you["wt"], 140, 330, 212), num, wear } };
}

/** What the town's page finds on the window it sits in (BB_TOWN.friends) while he is in a room with somebody. */
export interface Walking {
  wire: Wire;
  code: string;
  /** 1: whoever made the room; 2: the friend. */
  w: number;
  /** Who else is in the room just now. */
  here: number[];
}
/** The room as the town hears it. Undefined: not in one. `me`: this phone's id in the room. */
export function walkingFrom(s: RoomState | null, me: string, wire: Wire): Walking | undefined {
  if (s?.at !== "in") return undefined;
  const w = s.leader ? 1 : 2;
  return { wire, code: s.code, w, here: s.members.some((m) => m.id !== me && !m.away) ? [3 - w] : [] };
}
