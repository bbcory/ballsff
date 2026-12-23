/** Career · Football world — a made-up player for tests and checks. Not used by the app. */
import { buildAttrs } from "@/lib/rebuild/ratings";
import type { Pos } from "@/lib/rebuild/types";
import type { CareerPlayer, FootballPos } from "../../contract";

export function testPlayer(pos: FootballPos, ovr: number, opts: { age?: number; seed?: number; ceil?: number } = {}): CareerPlayer {
  const a = buildAttrs(pos as Pos, ovr, {}, opts.seed ?? 7) as Record<string, number>;
  const ceil = Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Math.min(99, v + (opts.ceil ?? 20))]));
  return {
    id: "me-test",
    first: "Test",
    last: "Player",
    num: "7",
    town: "Springfield",
    origin: "unknown",
    sport: "nfl",
    pos,
    age: opts.age ?? 17,
    body: { ht: 74, wt: 215, arm: 32, hand: "right" },
    ceil,
    now: a,
    part: {},
    points: 0,
    breaks: 0,
    look: { skin: "#8d5524", head: "oval", face: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, shape: {}, tattoos: {} },
    gear: {},
    badges: {},
    loadouts: [[], []],
    loadout: 0,
    anims: {},
    persona: { me: 0, loud: 0, brand: 0 },
    wear: 10,
  };
}
