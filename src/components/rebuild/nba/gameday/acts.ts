/**
 * What he does when he isn't shooting: which contest, rebound, pass, catch, stance or celebration (clips from
 * scripts/athlete/anim/acts.py). Like finishes.ts, every choice comes from things both phones have.
 */
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import type { HandShape } from "@/components/rebuild/athlete/athlete";
import { roll } from "./finishes";

/** The first is the one Career shows for a celebration he picked. */
export const EMOTES = {
  cheer: ["e_pump", "e_fist", "e_clap"],
  three: ["e_three", "e_ice"],
  slam: ["e_flex", "e_roar", "e_chest"],
  sad: ["e_sad"],
  clap: ["e_clap"],
  what: ["e_what"],
  shrug: ["e_shrug"],
  quiet: ["e_quiet"],
  point: ["e_point"],
  salute: ["e_salute"],
  rock: ["e_rock"],
} as const satisfies Record<string, readonly Move[]>;
export const emoteOf = (k: keyof typeof EMOTES, picked: boolean, n: number, id: string): Move => {
  const l = EMOTES[k];
  return picked ? l[0]! : l[Math.floor(roll("emote", n, id) * l.length)]!;
};
/** What his hands are while he does it. */
export const HANDS: Partial<Record<Move, HandShape>> = { e_flex: "fist", e_pump: "fist", e_fist: "fist", e_chest: "fist", e_point: "easy", e_quiet: "easy", e_salute: "easy", e_ice: "easy", i_hips: "easy" };

/** After a basket: does he make anything of it? An ordinary two is mostly just the next trip. */
export const celebrates = (kind: string, pts: number, n: number, id: string) => roll("glad", n, id) < (kind === "dunk" ? 0.85 : pts === 3 ? 0.75 : 0.22);

/** How he stands: `dead` when the play is over. It changes from one stop to the next, not while he stands there. */
export function stanceOf(id: string, dead: boolean, stop: number): Move {
  if (!dead) return roll("ready", id) < 0.5 ? "i_ready" : "idle";
  const r = roll("rest", id, stop);
  return r < 0.42 ? "i_tall" : r < 0.8 ? "i_hips" : "i_bent";
}

export const contestOf = (id: string, n: number, wide: boolean): Move => {
  const r = roll("contest", id, n);
  return wide ? (r < 0.55 ? "g_fly" : "g_high") : r < 0.5 ? "g_high" : r < 0.82 ? "g_wall" : "g_fly";
};
export const boardOf = (id: string, n: number): Move => (roll("board", id, n) < 0.62 ? "r_two" : "r_one");

/** Which pass: `side` = how far round from the way he faces (radians, + to his left), `far` in feet. */
export function passOf(id: string, n: number, side: number, far: number, hands: number, st?: string): { id: Move; mirror: boolean } | null {
  const a = Math.abs(side);
  const left = side > 0;
  if (st === "behind") return { id: "p_behind", mirror: !left };
  if (st === "onehand") return a < 0.7 ? { id: "p_one", mirror: false } : { id: "p_side", mirror: !left };
  if (st === "nolook") return { id: "p_side", mirror: !left };
  const r = roll("pass", id, n);
  if (a < 0.6) return far > 24 ? { id: r < 0.6 ? "p_over" : "p_one", mirror: false } : r < 0.62 ? { id: "pass", mirror: false } : r < 0.84 ? { id: "p_one", mirror: false } : { id: "p_over", mirror: false };
  if (a < 2.3) return hands >= 80 && r < 0.14 ? { id: "p_behind", mirror: !left } : { id: "p_side", mirror: !left };
  return null;
}
