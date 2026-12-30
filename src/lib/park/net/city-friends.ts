/**
 * The City with a friend (BB Players/CITY-FRIENDS.md, step 1): two phones walk Coral Street and see each other. The room is Park's own
 * (room.ts: make a code, the friend types it), the walking goes phone to phone on a channel of its own, nothing is stored anywhere.
 * Pure. Everything here goes over TEST channels only.
 */
import { readOutfit, type Outfit } from "@/components/park/clothes/wear";
import { cleanCode, ROOM, type RoomState } from "./room";
import type { Wire } from "./types";

/** The switch. Off: no button anywhere, and nothing of this is fetched. On: still only the site admin sees it. */
export const CITY_FRIENDS = {
  on: false,
  /** Testers too (the app's own tester list), so that a friend can come on an account of their own. Only with `on`. */
  testers: false,
};
/** (On this PC, ?friends=1 shows it early; that is not in the app people get.) */
export const friendsOn = (siteAdmin: boolean, search = "", dev = false, on: boolean = CITY_FRIENDS.on, tester = false, testers: boolean = CITY_FRIENDS.testers): boolean =>
  (dev && new URLSearchParams(search).get("friends") === "1") || (on && (siteAdmin || (testers && tester)));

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
  /** The town says which gate this player stands at ("" none). */
  atGate?: (gate: "" | "cage" | "lot") => void;
}
/** The room as the town hears it. Undefined: not in one. `me`: this phone's id in the room. */
export function walkingFrom(s: RoomState | null, me: string, wire: Wire): Walking | undefined {
  if (s?.at !== "in") return undefined;
  const w = s.leader ? 1 : 2;
  return { wire, code: s.code, w, here: s.members.some((m) => m.id !== me && !m.away) ? [3 - w] : [] };
}

/**
 * Going in together: at a court's gate (the Cage, the Lot) both phones say they are there; one taps Go in and picks the code of a Park room
 * with friends, the other has ten seconds to Join. From there it is Park's own room and game (the Cage: with friends,
 * three a side; the Lot: two on two, the same team). Pure.
 */
export const GATE = { window: 10_000, again: 1000, quiet: 4000 } as const;
export type GateName = "cage" | "lot";
export const GATES: Record<GateName, string> = { cage: "the Cage", lot: "the Lot" };
const gateName = (v: unknown): GateName | "" => (v === "cage" || v === "lot" ? v : "");
export const gateChannel = (code: string) => `gate-${code}`;
export type GateSaid = { y: "at"; w: 1 | 2; gate: GateName | "" } | { y: "go"; w: 1 | 2; gate: GateName; park: string };
/** Heard from another phone: taken only if it is exactly one of the two. */
export function cleanGate(said: unknown): GateSaid | null {
  const { y, w, gate, park } = (said ?? {}) as { y?: unknown; w?: unknown; gate?: unknown; park?: unknown };
  if (w !== 1 && w !== 2) return null;
  if (y === "at") return { y, w, gate: gateName(gate) };
  const to = gateName(gate);
  if (y === "go" && to && typeof park === "string" && park.length === ROOM.codeLength && cleanCode(park) === park) return { y, w, gate: to, park };
  return null;
}
export interface Gate {
  /** The gate this phone stands at ("" none), and the one the friend's does, as last heard. */
  mine: GateName | "";
  theirs: GateName | "";
  heard: number;
  /** The friend has tapped Go in: their Park room, and until when Join shows. */
  asked: { park: string; until: number } | null;
  /** A code already joined or let pass: it is said more than once and must not come back. */
  done: string;
}
export const noGate = (): Gate => ({ mine: "", theirs: "", heard: -1e9, asked: null, done: "" });
export function gateHear(g: Gate, said: GateSaid, me: number, now: number): Gate {
  if (said.w === me) return g;
  if (said.y === "at") return { ...g, theirs: said.gate, heard: now };
  // (Only somebody standing at the gate is asked.)
  if (g.mine !== said.gate || said.park === g.done || g.asked?.park === said.park) return g;
  return { ...g, asked: { park: said.park, until: now + GATE.window } };
}
/** What the gate shows just now: nothing (null), who is there, and the room to join if one is offered. */
export function gateNow(g: Gate, now: number): { at: GateName; friend: boolean; join: string | null } | null {
  if (!g.mine) return null;
  return { at: g.mine, friend: g.theirs === g.mine && now - g.heard < GATE.quiet, join: g.asked && now < g.asked.until ? g.asked.park : null };
}
