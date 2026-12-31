/**
 * The City with friends (BB Players/CITY-FRIENDS.md): up to four phones walk the same street and see each other. The room is Park's own
 * (room.ts: make a code, the friend types it), the walking goes phone to phone on a channel of its own, nothing is stored anywhere.
 * Pure. Everything here goes over TEST channels only.
 */
import { readOutfit, type Outfit } from "@/components/park/clothes/wear";
import { cleanCode, ROOM, type RoomState } from "./room";
import type { Wire } from "./types";

import { CITY_FRIENDS, friendsOn } from "./city-friends-switch";
export { CITY_FRIENDS, friendsOn };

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
/**
 * The stop on what it can cost (Cory, Dec 31: nothing may cost money without asking him again). The service counts messages, and the app
 * can't see that count without a database change, so each phone is held to so long a day, and a street to two phones. Two phones walking
 * come to about 50,000 messages an hour.
 */
export const CITY_LIMIT = { phones: 2, ms: 40 * 60_000, key: "bb-city-friends-day" } as const;
export const CITY_OVER = "That's today's 40 minutes with a friend. It's back tomorrow.";
/** What the other phone shows when this one's time ran out. */
export const CITY_THEIRS_OVER = "Your friend is out of City time for today.";
/** Said on the gate's channel as this phone's time runs out, just before it leaves. An older app takes no notice. */
export const saidOver = (said: unknown): boolean => {
  const { y, w } = (said ?? {}) as { y?: unknown; w?: unknown };
  return y === "over" && isSeat(w);
};
/** Time used on `day`, from what this phone kept ("day|ms"): another day, or nothing readable, is none. */
export function usedOn(kept: string | null, day: string): number {
  const [was, ms] = (kept ?? "").split("|");
  const n = Number(ms);
  return was === day && Number.isFinite(n) && n > 0 ? n : 0;
}
export const legsChannel = (code: string) => `legs-${code}`;

/** A phone's number in the street, made from its id in the room: it stays when others come and go. */
export function seatOf(id: string): number {
  let h = 2166136261;
  for (let k = 0; k < id.length; k++) h = Math.imul(h ^ id.charCodeAt(k), 16777619);
  return h >>> 0 || 1;
}
const isSeat = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v > 0 && v < 2 ** 32;

/**
 * Waves and short lines: nothing is typed, only a number goes over. 0 is a wave with no words. Only ever added to at the end.
 */
export const SAYS = ["", "Over here", "Run it", "One more?", "Nice", "My bad", "Got to go"] as const;
/** At most one every so often (ms), each. */
export const SAY_EVERY = 2000;
export const sayChannel = (code: string) => `say-${code}`;
export function cleanSay(said: unknown): { w: number; n: number } | null {
  const { w, n } = (said ?? {}) as { w?: unknown; n?: unknown };
  return isSeat(w) && typeof n === "number" && Number.isInteger(n) && n >= 0 && n < SAYS.length ? { w, n } : null;
}

/**
 * Four at the Lot: football Park's games are for two phones, so with two or more friends at the gate he picks one, and the others go in
 * as a pair of their own. (Four in one football game would be a new game link for four phones: not built.)
 */
export const picksOne = (gate: GateName, atGate: number): boolean => gate === "lot" && atGate >= 2;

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
  if (!isSeat(w) || !you || typeof you !== "object") return null;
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
  /** This phone's number (seatOf). */
  w: number;
  /** Who else is in the room just now. */
  here: number[];
  /** Their names, by number. */
  names: Record<number, string>;
  /** Not drawn on this phone ("Hide"). */
  hidden: number[];
  /** This phone's own wave or line: its number in SAYS, and a count that goes up with each. */
  say?: { n: number; k: number };
  /** The town says which gate this player stands at ("" none). */
  atGate?: (gate: "" | "cage" | "lot") => void;
}
/** The room as the town hears it. Undefined: not in one. `me`: this phone's id in the room. */
export function walkingFrom(s: RoomState | null, me: string, wire: Wire, hidden: ReadonlySet<string> = new Set()): Walking | undefined {
  if (s?.at !== "in") return undefined;
  const others = s.members.filter((m) => m.id !== me);
  return {
    wire,
    code: s.code,
    w: seatOf(me),
    here: others.filter((m) => !m.away).map((m) => seatOf(m.id)),
    names: Object.fromEntries(others.map((m) => [seatOf(m.id), m.name])),
    hidden: others.filter((m) => hidden.has(m.id)).map((m) => seatOf(m.id)),
  };
}

/**
 * Going in together: at a court's gate (the Cage, the Lot) the phones say they are there; one taps Go in and picks the code of a Park room
 * with friends, the others have ten seconds to Join. From there it is Park's own room and game (the Cage: with friends,
 * three a side; the Lot: two on two, the same team). Pure.
 */
export const GATE = { window: 10_000, again: 1000, quiet: 4000 } as const;
export type GateName = "cage" | "lot";
/**
 * Four at the Cage: Park's room holds three against the computer, so with three friends beside him the maker's room opens with people on
 * both teams (two and two, the computer's one man each). The room shares them out as they come. `atGate`: friends at his gate, not him.
 */
export const bothTeams = (gate: GateName, atGate: number): boolean => gate === "cage" && atGate >= 3;
export const GATES: Record<GateName, string> = { cage: "the Cage", lot: "the Lot" };
const gateName = (v: unknown): GateName | "" => (v === "cage" || v === "lot" ? v : "");
export const gateChannel = (code: string) => `gate-${code}`;
export type GateSaid = { y: "at"; w: number; gate: GateName | "" } | { y: "go"; w: number; gate: GateName; park: string; to?: number };
/** Heard from another phone: taken only if it is exactly one of the two. */
export function cleanGate(said: unknown): GateSaid | null {
  const { y, w, gate, park, to: one } = (said ?? {}) as { y?: unknown; w?: unknown; gate?: unknown; park?: unknown; to?: unknown };
  if (!isSeat(w)) return null;
  if (y === "at") return { y, w, gate: gateName(gate) };
  const to = gateName(gate);
  if (y === "go" && to && typeof park === "string" && park.length === ROOM.codeLength && cleanCode(park) === park && (one === undefined || isSeat(one))) return { y, w, gate: to, park, ...(one === undefined ? {} : { to: one }) };
  return null;
}
export interface Gate {
  /** The gate this phone stands at ("" none), and the ones the friends' do, as last heard. */
  mine: GateName | "";
  theirs: Record<number, { gate: GateName | ""; heard: number }>;
  /** The friend has tapped Go in: their Park room, and until when Join shows. */
  asked: { park: string; until: number; from: number } | null;
  /** A code already joined or let pass: it is said more than once and must not come back. */
  done: string;
}
export const noGate = (): Gate => ({ mine: "", theirs: {}, asked: null, done: "" });
export function gateHear(g: Gate, said: GateSaid, me: number, now: number): Gate {
  if (said.w === me) return g;
  if (said.y === "at") return { ...g, theirs: { ...g.theirs, [said.w]: { gate: said.gate, heard: now } } };
  // (Meant for one of the others: at the Lot four friends go in as two pairs.)
  if (said.to !== undefined && said.to !== me) return g;
  // (Only somebody standing at the gate is asked.)
  if (g.mine !== said.gate || said.park === g.done || g.asked?.park === said.park) return g;
  return { ...g, asked: { park: said.park, until: now + GATE.window, from: said.w } };
}
/** What the gate shows just now: nothing (null), which friends are there, and the room to join if one is offered. */
export function gateNow(g: Gate, now: number): { at: GateName; friends: number[]; join: string | null; from?: number } | null {
  if (!g.mine) return null;
  const friends = Object.entries(g.theirs).flatMap(([w, t]) => (t.gate === g.mine && now - t.heard < GATE.quiet ? [Number(w)] : []));
  const asked = g.asked && now < g.asked.until ? g.asked : null;
  return { at: g.mine, friends, join: asked?.park ?? null, ...(asked ? { from: asked.from } : {}) };
}
