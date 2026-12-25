/**
 * Which of the catalogue's moves an arcade man does when he isn't dribbling or shooting: how he waits, guards, contests, rebounds,
 * reaches and gets beaten (clips from scripts/athlete/hoops2/). Only asked with the arcade look on. Like acts.ts, every choice comes
 * from things both phones have (who he is, his place in the five, the game's step), and changes only what is seen.
 */
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import { ready } from "@/components/rebuild/athlete/packs";
import type { Ent, PPlayer } from "@/lib/rebuild/nba/play/sim";
import { roll } from "./finishes";

const big = (p: PPlayer) => p.ht >= 81;

// ── standing ────────────────────────────────────────────────────────────────
/** Six or more in each, all different, so that no two of the five can be in the same one (see `turn`). */
export const WAITS = ["w_loose", "w_hand", "w_toes", "w_target", "i_hips", "w_peek", "w_clapfor", "w_rub", "w_direct", "w_shout"] as const;
export const OFF_GUARD = ["i_deny", "w_toes", "i_point", "w_peek", "w_shout", "w_rub", "w_direct"] as const;
export const DEAD = ["w_loose", "w_knees", "w_folded", "w_argue", "w_head", "w_shoe", "w_board", "w_shorts", "i_talk", "w_jersey", "i_hips", "w_reach", "w_out", "w_in"] as const;
export const GUARDS = ["guard", "gd_wide", "gd_high", "gd_back", "gd_low", "gd_chest"] as const;

/** Which of a list a man is in. Everyone goes back through it one at a time, a fifth of a turn after the man before him, into the
 *  shape that has just come free: nobody does the same one twice running, and no two of the five are ever in the same one. */
export function turn(list: readonly string[], place: number, n: number, every: number, from = 0): string {
  const at = place - Math.floor(n / every - place / 5) + from;
  return list[((at % list.length) + list.length) % list.length]!;
}

/** `near`: feet from the rim his team is after. `trip`: something that is the same all the way down the floor. */
export function standOf(e: Ent, n: number, o: { dead: boolean; guard: boolean; near: number; from: number }): Move {
  const place = e.i % 5;
  if (o.dead) return ready<Move>(turn(DEAD, place, n, 260, o.from), "nba");
  const id = turn(o.guard ? OFF_GUARD : WAITS, place, n, o.guard ? 200 : 230, o.from);
  // (A big man near the rim backs in and shows a hand, or wants it thrown up there; nobody stands about in there.)
  if (!o.guard && o.near < 13 && big(e.pl)) return ready<Move>(id === "w_hand" || id === "w_target" || id === "w_clapfor" ? "w_lob" : "w_post", "nba");
  return ready<Move>(id, "nba");
}
/** Guarding the ball: and now and then he slaps the floor as he sets himself. */
export function guardOf(e: Ent, n: number, onBall: boolean, away: number): string {
  const place = e.i % 5;
  const id = turn(GUARDS, place, n, 240);
  const at = Math.floor(n / 84);
  if (onBall && away > 7 && roll("slap", e.pl.id, at) < 0.05) return ready("gd_slap", "nba");
  return ready(id, "nba");
}
export const SLIDES = ["g_side", "sl_low", "sl_high"] as const;
export const slideOf = (id: string): string => ready(SLIDES[Math.floor(roll("slide", id) * SLIDES.length)]!, "nba");

// ── one-offs ────────────────────────────────────────────────────────────────
export const POOLS = {
  contest: ["g_high", "g_late", "g_wall", "g_turn", "g_late", "g_high"],
  wide: ["g_fly", "g_long", "g_late", "g_long"],
  block: ["g_block", "g_spike", "g_pin"],
  board: ["r_two", "r_one", "r_snatch", "r_tip", "r_wide"],
  boardBig: ["r_snatch", "r_two", "r_wide"],
  boardRun: ["r_fly", "r_one", "r_fly", "r_tip"],
  reach: ["s_poke", "s_rip", "s_lunge", "s_rip"],
  swat: ["s_swipe", "s_two"],
  beaten: ["x_back", "x_grab", "x_skate", "x_grab"],
  fallen: ["x_slip", "x_plant", "x_slip"],
  up: ["h_up", "h_tall", "h_wave"],
  box: ["h_box", "h_wedge", "h_seat"],
  // Passes: straight ahead, a long way, to a man beside him (by how good his hands are), right beside him, behind him, and lobs.
  pass: ["pass", "p_bounce", "p_touch", "p_push", "p_one", "p_scoop", "p_over"],
  passFar: ["p_over", "p_outlet", "p_skip", "p_one"],
  passSide: ["p_side", "p_wrap", "p_shovel", "p_bounce1", "p_hook"],
  passSlick: ["p_nolook", "p_wrap", "p_behind", "p_shovel", "p_bounce1", "p_hook", "p_side"],
  passNear: ["p_hand", "p_shovel", "p_side"],
  passBack: ["p_back", "p_drop"],
  passLob: ["p_lob", "p_over"],
  passOne: ["p_one", "p_push", "p_scoop"],
  passLook: ["p_nolook", "p_back"],
  // Catches: standing, on the run, off to one side, up high, big men, and a ball that is simply there.
  take: ["catch", "c_pop", "c_hop", "c_low", "c_shield", "c_dig"],
  takeBig: ["c_body", "catch", "c_pop", "c_shield"],
  takeRun: ["c_run", "catch", "c_shield"],
  takeSide: ["c_side", "c_wide", "c_back"],
  takeUp: ["c_high", "c_snag"],
  got: ["catch", "c_shield", "c_pop"],
} as const satisfies Record<string, readonly string[]>;
export type Pool = keyof typeof POOLS;
/** One of a pool, by the step it happened on, and never the one he did last. (Its own name, whether or not its pack is here yet: two
 *  phones must agree on what came before. `ready` turns it into what can be shown.) */
export function oneOf(pool: Pool, id: string, n: number, last = ""): string {
  const l = (POOLS[pool] as readonly string[]).filter((m) => m !== last);
  return l[Math.floor(roll(pool, n, id) * l.length)]!;
}
/** The ones made for a man on his right: all the rest that go sideways go to his left. */
const TO_RIGHT = new Set(["p_bounce1", "p_drop"]);
/** Which pass, from acts.ts's `passOf`: `side` = how far round from the way he faces (radians, + to his left), `far` in feet, `st` =
 *  a Career player's chosen way, or "lob". */
export function passPool(side: number, far: number, hands: number, st?: string): Pool {
  const a = Math.abs(side);
  if (st === "onehand" && a < 0.7) return "passOne";
  if (st === "nolook") return "passLook";
  if (a > 2.3) return "passBack";
  if (st === "lob") return "passLob";
  if (a < 0.6) return far > 24 ? "passFar" : "pass";
  return far < 7 ? "passNear" : hands >= 60 ? "passSlick" : "passSide";
}
export const passFlip = (move: string, side: number) => (Math.abs(side) < 0.6 ? false : TO_RIGHT.has(move) ? side > 0 : side < 0);
/** Which catch. `up`: he is off the floor for it, or bringing a rebound down. `side` as above. */
export const takePool = (e: Ent, o: { up: boolean; got: boolean; side: number; going: number }): Pool => (o.up ? "takeUp" : o.got ? "got" : Math.abs(o.side) > 0.6 ? "takeSide" : o.going > 7 ? "takeRun" : big(e.pl) ? "takeBig" : "take");
/** Drawn for a ball coming from his left. */
export const LEFTWARD = new Set(["c_side", "c_wide", "c_back", "c_run"]);
/** Both hands go to the ball. */
export const TWO_HANDS = new Set<string>(["r_two", "r_snatch", "r_wide"]);
/** Held stances, that the game's clock runs. */
export const HELD = new Set<string>([...POOLS.up, ...POOLS.box]);
