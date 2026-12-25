/**
 * What he does when he isn't shooting: which contest, rebound, pass, catch, stance or celebration (clips from
 * scripts/athlete/anim/acts.py). Like finishes.ts, every choice comes from things both phones have.
 */
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import type { HandShape } from "@/components/rebuild/athlete/athlete";
import type { Ent, Ev } from "@/lib/rebuild/nba/play/sim";
import { roll } from "./finishes";

/** Moves only the arcade set has (scripts/athlete/anim/arcade_show.py): asked for only while that set is in. */
const own = (...ids: string[]) => ids as Move[];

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
const MORE: Partial<Record<keyof typeof EMOTES, Move[]>> = { cheer: own("e_plane", "e_leap"), three: own("e_bow", "e_plane"), slam: own("e_stomp", "e_leap"), sad: own("e_down") };
export const emoteOf = (k: keyof typeof EMOTES, picked: boolean, n: number, id: string, arcade = false): Move => {
  const l: readonly Move[] = arcade ? [...EMOTES[k], ...(MORE[k] ?? [])] : EMOTES[k];
  return picked ? l[0]! : l[Math.floor(roll("emote", n, id) * l.length)]!;
};
/** What his hands are while he does it. */
export const HANDS: Partial<Record<string, HandShape>> = { e_wag: "point", i_point: "point", e_argh: "fist", e_stomp: "fist", h_rim: "fist", h_rim1: "fist", e_flex: "fist", e_pump: "fist", e_fist: "fist", e_chest: "fist", e_point: "easy", e_quiet: "easy", e_salute: "easy", e_ice: "easy", i_hips: "easy", er_fist: "fist", er_point: "point", er_tap: "fist", er_arms: "open", er_ear: "easy" };

/** After a basket: does he make anything of it? An ordinary two is mostly just the next trip. `flow`: the game never stops, so he does it on the run. */
export const celebrates = (kind: string, pts: number, n: number, id: string, flow = false) => roll("glad", n, id) < (kind === "dunk" ? 0.85 : pts === 3 ? 0.75 : flow ? 0.34 : 0.22);

/** Arcade: what everybody else makes of what has just happened: who, which move, and how long it takes him (seconds). */
export function feel(ev: Ev, ents: readonly Ent[]): { i: number; id: Move; wait: number }[] {
  const out: { i: number; id: Move; wait: number }[] = [];
  const one = (i: number, often: number, ...of: string[]) => {
    const p = ents[i]?.pl.id;
    if (p === undefined || roll("feel", ev.n, p) >= often) return;
    out.push({ i, id: own(...of)[Math.floor(roll("which", ev.n, p) * of.length)]!, wait: 0.1 + 0.5 * roll("wait", ev.n, p) });
  };
  if (ev.k === "make" && ev.kind !== "ft") {
    const big = ev.kind === "dunk" || ev.pts === 3;
    const us = ents[ev.e]?.team;
    for (const o of ents)
      if (o.i !== ev.e) {
        if (o.team === us) one(o.i, big ? 0.7 : 0.35, ...(big ? ["e_leap", "e_fist", "e_clap", "e_point", "e_plane"] : ["e_clap", "e_point"]));
        else one(o.i, big ? 0.6 : 0.3, "e_down", "e_sad", "e_what", "e_shrug");
      }
  } else if (ev.k === "miss" && ev.kind !== "ft") one(ev.e, 0.45, "e_argh", "e_sad");
  else if (ev.k === "block") {
    one(ev.by, 0.75, "e_wag", "e_roar", "e_stomp");
    one(ev.e, 0.5, "e_what", "e_argh");
  } else if (ev.k === "steal") one(ev.e, 0.6, "e_down", "e_sad");
  return out;
}

/** How he stands: `dead` when the play is over. It changes from one stop to the next, not while he stands there. */
export function stanceOf(id: string, dead: boolean, stop: number, arcade?: { n: number; guard: boolean }): Move {
  if (arcade) {
    // Nobody stands the same way for long, and no two men change at once.
    const every = dead ? 300 : 210;
    const r = roll("stand", id, dead ? stop : 0, Math.floor(arcade.n / every + roll("turn", id)));
    const all = dead ? own("i_tall", "i_hips", "i_bent", "i_wipe", "i_shake", "i_talk") : arcade.guard ? own("i_deny", "i_deny", "idle", "i_point") : own("idle", "i_ready", "i_call", "i_call", "i_point");
    return all[Math.floor(r * all.length)]!;
  }
  if (!dead) return roll("ready", id) < 0.5 ? "i_ready" : "idle";
  const r = roll("rest", id, stop);
  return r < 0.42 ? "i_tall" : r < 0.8 ? "i_hips" : "i_bent";
}

/** `chase`: an arcade man coming at it flat out. */
export const contestOf = (id: string, n: number, wide: boolean, chase = false): Move => {
  if (chase) return own("g_chase")[0]!;
  const r = roll("contest", id, n);
  return wide ? (r < 0.55 ? "g_fly" : "g_high") : r < 0.5 ? "g_high" : r < 0.82 ? "g_wall" : "g_fly";
};
export const boardOf = (id: string, n: number): Move => (roll("board", id, n) < 0.62 ? "r_two" : "r_one");

/** Which pass: `side` = how far round from the way he faces (radians, + to his left), `far` in feet. */
export function passOf(id: string, n: number, side: number, far: number, hands: number, st?: string, arcade = false): { id: Move; mirror: boolean } | null {
  const a = Math.abs(side);
  const left = side > 0;
  if (st === "behind") return { id: "p_behind", mirror: !left };
  if (st === "onehand") return a < 0.7 ? { id: "p_one", mirror: false } : { id: "p_side", mirror: !left };
  if (st === "nolook") return { id: arcade ? own("p_nolook")[0]! : "p_side", mirror: !left };
  const r = roll("pass", id, n);
  if (a < 0.6) return far > 24 ? { id: r < 0.6 ? "p_over" : "p_one", mirror: false } : r < 0.62 ? { id: "pass", mirror: false } : r < 0.84 ? { id: "p_one", mirror: false } : { id: "p_over", mirror: false };
  // (The arcade is where these belong: a man with any handle at all shows off.)
  if (arcade && a < 2.3 && hands >= 60 && r < 0.55) return { id: r < 0.25 ? "p_behind" : own("p_nolook")[0]!, mirror: !left };
  if (a < 2.3) return hands >= 80 && r < 0.14 ? { id: "p_behind", mirror: !left } : { id: "p_side", mirror: !left };
  return null;
}
