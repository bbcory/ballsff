/**
 * Which of the catalogue's moves an arcade man does when he isn't dribbling or shooting: how he waits, guards, contests, rebounds,
 * reaches and gets beaten (clips from scripts/athlete/hoops2/). Only asked with the arcade look on. Like acts.ts, every choice comes
 * from things both phones have (who he is, his place in the five, the game's step), and changes only what is seen.
 */
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import { ready } from "@/components/rebuild/athlete/packs";
import type { Ent, Ev, PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { Skills } from "../../gameday/fit";
import { roll } from "./finishes";
import { leaning } from "./handle";
import { listFor } from "./idle-hands";

const big = (p: PPlayer) => p.ht >= 81;

// ── standing ────────────────────────────────────────────────────────────────
/** Six or more in each, all different, so that no two of the five can be in the same one (see `turn`). */
export const WAITS = ["w_loose", "w_hand", "w_toes", "w_target", "i_hips", "w_peek", "w_clapfor", "w_rub", "w_direct", "w_shout"] as const;
export const OFF_GUARD = ["i_deny", "w_toes", "i_point", "w_peek", "w_shout", "w_rub", "w_direct"] as const;
export const DEAD = ["w_loose", "w_knees", "w_folded", "w_argue", "w_head", "w_shoe", "w_board", "w_shorts", "i_talk", "w_jersey", "i_hips", "w_reach", "w_out", "w_in"] as const;
export const GUARDS = ["guard", "gd_wide", "gd_high", "gd_back", "gd_low", "gd_chest"] as const;

/** Which of a list a man is in. Everyone goes back through it one at a time, a fifth of a turn after the man before him, into the
 *  shape that has just come free: nobody does the same one twice running, and no two of the five are ever in the same one. */
export function turn(list: readonly string[], place: number, n: number, every: number): string {
  const at = place - Math.floor(n / every - place / 5);
  return list[((at % list.length) + list.length) % list.length]!;
}

/** `near`: feet from the rim his team is after; `ball`: from the ball, while a teammate has it. */
export function standOf(e: Ent, n: number, o: { dead: boolean; guard: boolean; near: number; ball: number; ft?: boolean | undefined }): Move {
  const place = e.i % 5;
  if (o.dead) return ready<Move>(turn(listFor(DEAD, e.team, o.ft && o.near < 22), place, n, 260), "nba");
  const id = turn(listFor(o.guard ? OFF_GUARD : WAITS, e.team), place, n, o.guard ? 200 : 230);
  // (Standing right by the man with the ball, he is there to be run into.)
  if (!o.guard && o.ball < 6.5) return ready<Move>("w_screen", "nba");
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
export const SLIDES = ["g_side", "sl_low", "sl_high", "sl_dig", "sl_bar"] as const;
/** A man's OWN way of sliding, by his build and how he defends: a big one upright with a forearm out, a ball hawk sat down with a hand
 *  on the ball. From his id, so both phones say the same. */
export function slideOf(p: PPlayer): string {
  const big = p.ht >= 80, hawk = !big && Math.max(p.a.stl, p.a.pdf) >= 77;
  // (In the order of SLIDES.)
  const w = big ? [1, 1, 1, 0, 3] : hawk ? [1, 1.5, 1.5, 2.5, 0] : [1, 1.5, 1.5, 1.2, 0.4];
  let u = roll("slide", p.id) * w.reduce((a, b) => a + b, 0);
  return ready(SLIDES[w.findIndex((x) => (u -= x) < 0)] ?? "g_side", "nba");
}

// ── one-offs ────────────────────────────────────────────────────────────────
export const POOLS = {
  // (By how tall he is: a small man stretches for it, a big one goes straight up. Pack nba-again.)
  contest: ["g_high", "g_late", "g_wall", "g_turn", "g_slide"],
  contestSmall: ["g_stretch", "g_high", "g_late", "g_turn", "g_slide"],
  contestBig: ["g_tree", "g_high", "g_wall", "g_late"],
  wide: ["g_fly", "g_long", "g_late", "g_peel"],
  block: ["g_block", "g_spike", "g_pin"],
  board: ["r_two", "r_one", "r_snatch", "r_tip", "r_wide", "r_outlet"],
  boardBig: ["r_snatch", "r_two", "r_wide", "r_outlet"],
  boardRun: ["r_fly", "r_one", "r_fly", "r_tip"],
  reach: ["s_poke", "s_rip", "s_lunge", "s_rip"],
  swat: ["s_swipe", "s_two"],
  // (The park: no crouch in it, for that is what guarding looks like on a phone.)
  lost: ["x_lost", "x_wrong", "x_drop"],
  beaten: ["x_drop", "x_back", "x_grab", "x_skate", "x_whip", "x_heel"],
  fallen: ["x_slip", "x_plant", "x_slip"],
  // Arcade rules (pack nba-reads): beaten badly by a move, a wild miss at the ball, a pass picked off, a shot sent back on time.
  ankles: ["x_trip", "x_spill", "x_plant"],
  lunge: ["x_lunge", "x_overreach", "x_stumble"],
  // The same, when he is on the move again before a man could be down and up: he nearly goes, and doesn't.
  nearly: ["x_skate", "x_overreach", "x_grab"],
  // Really broken, and still up. On his feet: the game slides him, and a hand on the floor (x_plant) would be dragged along.
  shook: ["x_windmill", "x_skate", "x_overreach"],
  pick: ["c_pick", "c_snag"],
  swatBig: ["g_swat", "g_smash", "g_sweep"],
  // From behind (pack nba-chase), by what the game says it was as his hand got there.
  chase: ["k_slap", "k_tip", "k_seats", "k_slap"],
  chasePin: ["k_pin", "k_pin2", "k_pin"],
  after: ["e_stare", "e_no"],
  up: ["h_up", "h_tall", "h_wave"],
  box: ["h_box", "h_wedge", "h_seat", "h_wide", "h_hip"],
  // The ball after a basket: standing there, or already on his way to the line (pack nba-more).
  net: ["n_get", "n_get2"],
  netGo: ["n_getgo"],
  // Passes: straight ahead, a long way, to a man beside him (by how good his hands are), right beside him, behind him, and lobs.
  pass: ["pass", "p_bounce", "p_touch", "p_push", "p_one", "p_scoop", "p_over", "p_hip"],
  // (The same straight ahead, on the run: pack nba-more's chest pass with it.)
  passGo: ["p_chest", "pass", "p_bounce", "p_touch", "p_push", "p_one", "p_scoop", "p_over", "p_hip"],
  passFar: ["p_over", "p_outlet", "p_skip", "p_one"],
  passRun: ["p_outlet"],
  passSide: ["p_wrap", "p_shovel", "p_bounce1", "p_hook"],
  passSlick: ["p_nolook", "p_wrap", "p_behind", "p_shovel", "p_bounce1", "p_hook"],
  passNear: ["p_hand", "p_shovel"],
  // (The ones for show, each for its own moment: `showPass`.)
  passThread: ["p_bounce", "p_bounce1"],
  passPlain: ["p_shovel", "p_hook", "p_bounce1", "p_hip"],
  passRound: ["p_wrap"],
  passShowAll: ["p_nolook", "p_behind", "p_wrap"],
  passBack: ["p_back", "p_drop"],
  passLob: ["p_lob", "p_over"],
  // (Pack nba-lobs.) Up off the backboard, and going up for a lob.
  passGlass: ["p_glass", "p_glass2", "p_glass"],
  takeLob: ["c_lob", "c_lob1", "c_lob"],
  passOne: ["p_one", "p_push", "p_scoop"],
  passLook: ["p_nolook", "p_back"],
  // Catches: standing, on the run, off to one side, up high, big men, and a ball that is simply there.
  take: ["catch", "c_pop", "c_hop", "c_low", "c_shield", "c_dig"],
  takeBig: ["c_body", "catch", "c_pop", "c_shield"],
  takeRun: ["c_run", "catch", "c_shield"],
  takeSide: ["c_side", "c_wide", "c_back"],
  takeUp: ["c_high", "c_snag"],
  // (The park, each for its own moment: `parkTake`.)
  takeFloor: ["c_low", "catch"],
  takeTight: ["c_shield", "catch"],
  takeTightBig: ["c_shield", "c_body"],
  takeOpen: ["c_pop", "c_hop"],
  got: ["catch", "c_shield", "c_pop"],
  // What he makes of it himself: an ordinary basket, a three, a dunk. (No real player's own.)
  cheer: ["e_dust", "e_tap", "e_pump", "e_brush", "e_guns", "e_fist", "e_smart", "e_hype"],
  three: ["e_wrist", "e_three", "e_guns", "e_bow", "e_ear", "e_smart", "e_guitar", "e_slide", "e_tap", "e_plane"],
  slam: ["e_flex", "e_beat", "e_roar", "e_hammer", "e_muscle", "e_stomp", "e_pull", "e_row", "e_kick", "e_spin", "e_drum", "e_robot", "e_chest", "e_hype", "e_leap"],
} as const satisfies Record<string, readonly string[]>;
export type Pool = keyof typeof POOLS;
/** Straight at the shot, by how tall he is. */
export const contestBy = (p: PPlayer): Pool => (big(p) ? "contestBig" : p.ht <= 76 ? "contestSmall" : "contest");
/** Pools that share moves: the last one counts for all of them. */
export const KIN = (p: Pool) => (/^pass/.test(p) ? "pass" : /^(take|got)/.test(p) ? "take" : /^board/.test(p) ? "board" : p === "wide" || /^contest/.test(p) ? "contest" : /^(nearly|lunge|shook)$/.test(p) ? "beaten" : p === "three" || p === "slam" ? "cheer" : p === "netGo" ? "net" : p);
/** One of a pool, by the step it happened on, and never the one he did last. (Its own name, whether or not its pack is here yet: two
 *  phones must agree on what came before. `ready` turns it into what can be shown.) */
export function oneOf(pool: Pool, id: string, n: number, last = "", sk?: Skills, /** And what somebody else on the floor did last from it: not that either, while there is a third. */ theirs = ""): string {
  // (A list of one has nothing else to offer: the same again.)
  const all = POOLS[pool] as readonly string[], own = all.length > 1 ? all.filter((m) => m !== last) : all;
  const rest = own.filter((m) => m !== theirs), l = rest.length ? rest : own;
  return leaning(l, roll(pool, n, id), sk);
}
/** A wind-up, or a lunge, by which way it goes from him: `a` radians, + = to his left. `right` = the ball is in his right hand. */
export interface Aim {
  id: string;
  mirror: boolean;
}
/** What a move asks of the man guarding him, which is what its wind-up has to say: a drive wants a body in front of it, a crossover a
 *  hand on the ball, and one that stays asks him not to bite. */
const SAYS: Record<string, "drive" | "cross" | "stay"> = { burst: "drive", inout: "drive", spin: "drive", cross: "cross", between: "cross", behind: "cross", hesi: "stay", back: "stay" };
/** `move`: which one the game has him winding up for, meant or not (none = only which way, as before). */
export function moveTell(a: number, right: boolean, move = ""): Aim {
  const says = SAYS[move], mirror = !right;
  if (says === "stay") return { id: "t_stay", mirror };
  if (Math.abs(a) < 0.5) return { id: says === "cross" ? "t_cahead" : "t_ahead", mirror };
  // (Drawn with the ball in his right hand: away from that hand, and toward it.)
  const way = a > 0 === right ? "left" : "right";
  return { id: says === "drive" ? `t_d${way}` : says === "cross" ? `t_c${way}` : `t_${way}`, mirror };
}
/** Thrown in after a basket: his feet stay behind the line. Off to one side of him it is an ordinary pass's wind-up. */
export const throwIn = (a: number, over: boolean): Aim => (Math.abs(a) > 0.9 ? passTell(a) : { id: over ? "t_inover" : "t_in", mirror: a < 0 });
/** How far into going for the ball in the net he is, 0…1: hands out as it drops, and closed on it by about the 24th step. */
export const netAt = (t: number): number => Math.min(1, Math.max(0, (t - 4) / 20));
/** `big` (the park): the ball high behind him and his other arm straight out at the man who gets it, to be read on a phone. */
export function passTell(a: number, big = false): Aim {
  const far = Math.abs(a), k = far < 0.45 ? 0 : far < 1.7 ? 1 : 2;
  return { id: (big ? ["t_bpass", "t_bside", "t_bback"] : ["t_pass", "t_passside", "t_passback"])[k]!, mirror: a < 0 };
}
export const laneOf = (a: number): Aim => ({ id: Math.abs(a) < 0.7 ? "x_laneup" : "x_lane", mirror: a < 0 });
/** How far into a wind-up he is drawn, 0…1 of it: on him within ten steps however long the game winds up, then only deeper. It is told
 *  the clock and nothing else: a fake is the same picture until he does not go. */
export const TELL = { frames: 24, there: 8, last: 22, steps: 10 } as const;
export function tellAt(t: number, T: number): number {
  const quick = Math.min(TELL.steps, T * 0.7);
  const f = t < quick ? (TELL.there * t) / quick : TELL.there + (TELL.last - TELL.there) * Math.min(1, (t - quick) / Math.max(1, T - quick));
  return f / (TELL.frames - 1);
}

/** What a miss does to a man, by who he is: one shakes his head, one claps for the next play, one looks up at the board. */
export const DOWNS = ["e_nah", "e_next", "e_board"] as const;
const STANDING = new Set<string>(["e_nah", "e_board"]);
/** What everybody else makes of what has just happened: who, which move, and how long it takes him (seconds). As acts.ts's `feel`, with
 *  the catalogue's, and no two teammates doing the same. */
export function feelOf(ev: Ev, ents: readonly Ent[], /** What each man did last: never the same twice running. */ last = new Map<string, string>()): { i: number; id: Move; wait: number }[] {
  const out: { i: number; id: Move; wait: number }[] = [];
  const used = new Set<string>();
  const one = (i: number, often: number, ...of: string[]) => {
    const e = ents[i];
    if (!e || roll("feel", ev.n, e.pl.id) >= often) return;
    // (Hands on his hips, or up at the board: that takes a man who is standing still. On the move nobody would see it.)
    const still = !(Math.hypot(e.vx, e.vy) > 3);
    const l = of.filter((m) => !used.has(e.team + m) && last.get(e.pl.id) !== m && (still || !STANDING.has(m)));
    if (!l.length) return;
    // (Every second time or so a let-down is his own way with it, if that one is open.)
    const mine = DOWNS[Math.floor(roll("takes", e.pl.id) * DOWNS.length)]!;
    const id = l.includes(mine) && roll("own", ev.n, e.pl.id) < 0.4 ? mine : l[Math.floor(roll("which", ev.n, e.pl.id) * l.length)]!;
    last.set(e.pl.id, id);
    used.add(e.team + id);
    out.push({ i, id: ready<Move>(id, "nba"), wait: 0.1 + 0.5 * roll("wait", ev.n, e.pl.id) });
  };
  if (ev.k === "make" && ev.kind !== "ft") {
    const loud = ev.kind === "dunk" || ev.pts === 3;
    const us = ents[ev.e]?.team;
    for (const o of ents)
      if (o.i !== ev.e) {
        if (o.team === us) one(o.i, loud ? 0.7 : 0.35, ...(loud ? ["e_leap", "e_jumps", "e_fist", "e_hype", "e_towel", "e_clap", "e_point", "e_drum"] : ["e_clap", "e_point", "e_tap", "e_guns", "e_dust"]));
        else one(o.i, loud ? 0.6 : 0.3, "e_down", "e_sad", "e_what", "e_shrug", "e_nah", "e_next");
      }
  } else if (ev.k === "miss" && ev.kind !== "ft") one(ev.e, 0.45, "e_argh", "e_sad", ...DOWNS);
  else if (ev.k === "block") {
    one(ev.by, 0.75, "e_roar", "e_stomp", "e_hammer", "e_muscle", "e_ear", "e_beat");
    one(ev.e, 0.5, "e_what", "e_argh", "e_board", "e_nah");
  } else if (ev.k === "steal") one(ev.e, 0.6, "e_down", "e_sad", "e_nah", "e_next");
  return out;
}
const WON = ["e_knee", "e_jumps", "e_towel", "e_knees", "e_bowl", "e_leap", "e_spin"] as const;
const LOST = ["e_down", "e_sad", "e_what", "e_argh", "e_shrug"] as const;
/** The last horn: five men, five ways to take it. */
export const endOf = (i: number, won: boolean, n: number): Move => {
  const l = won ? WON : LOST;
  return ready<Move>(l[(Math.floor(roll("end", n) * l.length) + (i % 5)) % l.length]!, "nba");
};
/** The ones made for a man on his right: all the rest that go sideways go to his left. */
const TO_RIGHT = new Set(["p_bounce1", "p_drop"]);
/** Which pass, from acts.ts's `passOf`: `side` = how far round from the way he faces (radians, + to his left), `far` in feet, `st` =
 *  a Career player's chosen way, or "lob". */
export function passPool(side: number, far: number, hands: number, st?: string, going = 0): Pool {
  const a = Math.abs(side);
  if (st === "onehand" && a < 0.7) return "passOne";
  if (st === "glass") return "passGlass";
  if (st === "nolook") return "passLook";
  // (Further round than he can throw it across himself.)
  if (a > 1.85) return "passBack";
  if (st === "lob") return "passLob";
  // (Ahead to a man who has run out, on the move himself: one hand, like a baseball.)
  if (a < 0.6 && far > 32 && going > 4) return "passRun";
  if (a < 0.6) return far > 24 ? "passFar" : going > 3 ? "passGo" : "pass";
  return far < 7 ? "passNear" : hands >= 60 ? "passSlick" : "passSide";
}
/** What is going on as he throws it (the park). */
export interface Moment {
  /** They are off and running: the ball has just been won, or the man it is for is flying to the basket. */
  fast: boolean;
  /** His side is on fire, or has the court for the so-manieth game running (0 to 1). */
  high: number;
  /** How far the nearest man guarding him is (feet), and how many of them stand close to the line of the pass. */
  press: number;
  lane: number;
}
/** That, read off the game as `e` throws it to `to`. `since` = steps since the ball was won, `hot` = his side is on fire, `wins` = games in a row. */
export function momentOf(ents: readonly Ent[], e: Ent, to: Ent, since: number, hot: boolean, wins: number): Moment {
  const [dx, dy] = [to.x - e.x, to.y - e.y];
  const l2 = dx * dx + dy * dy || 1;
  const them = ents.filter((o) => o.side !== e.side && !(o.down ?? 0));
  const lane = them.filter((o) => {
    const w = ((o.x - e.x) * dx + (o.y - e.y) * dy) / l2;
    return w > 0.12 && w < 0.88 && Math.abs((o.x - e.x) * dy - (o.y - e.y) * dx) / Math.sqrt(l2) < 3.2;
  }).length;
  return {
    // (Less than nothing: that was in the game before this one.)
    fast: (since >= 0 && since < 200) || Math.hypot(to.vx, to.vy) > 14,
    high: Math.min(1, (hot ? 0.7 : 0) + wins * 0.2),
    press: Math.min(...them.map((o) => Math.hypot(o.x - e.x, o.y - e.y)), 99),
    lane,
  };
}
/** The ones people talk about. */
export const FLASHY: ReadonlySet<string> = new Set(["p_nolook", "p_behind", "p_wrap", "p_back"]);
/**
 * A pass with something on it, if this is a moment for one. Between two men it goes off the floor; with a man up on him it goes round that man;
 * on the run, or with the crowd behind them, he looks the other way or takes it behind his back. A man without the hands for it doesn't try, and an
 * ordinary moment gets an ordinary pass: null. `u`: 0 to 1, the same for everybody who watches.
 */
export function showPass(side: number, far: number, hands: number, m: Moment, u: number): Pool | null {
  const a = Math.abs(side);
  if (a > 1.85 || far < 6 || far > 30) return null;
  // (First whether this is a time to show off at all: on the run, or hot. Then what the men in the way ask for.)
  const often = 0.02 + (hands - 58) * 0.002 + (m.fast ? 0.6 : 0) + m.high * 0.8;
  if (a >= 0.6 && hands >= 58 && u < often) return "passShowAll";
  if (m.lane >= 2 && a < 1.2 && far < 24) return "passThread";
  return a >= 0.6 && hands >= 58 && m.press < 4 && u > 0.8 ? "passRound" : null;
}
/** Which pass in the park: one for the moment, or a plain one. (The ones for show are not in the plain lists: there they come when they are earned.)
 *  `last`: his last one. Two for show running, by one man, is showing off. */
export function parkPass(side: number, far: number, hands: number, going: number, m: Moment, id: string, n: number, last = ""): Pool {
  const plain = passPool(side, far, hands, undefined, going);
  const show = showPass(side, far, hands, m, roll("show", n, id));
  if (show && (show === "passThread" || !FLASHY.has(last))) return show;
  return plain === "passSlick" || plain === "passSide" ? "passPlain" : plain;
}
/** Is there room to put it on the floor on its way to him: nobody standing in the line of it. */
export const floorFree = (ents: readonly Ent[], e: Ent, to: Ent): boolean => {
  const [dx, dy] = [to.x - e.x, to.y - e.y];
  const l2 = dx * dx + dy * dy || 1;
  return !ents.some((o) => {
    if (o === e || o === to) return false;
    const w = ((o.x - e.x) * dx + (o.y - e.y) * dy) / l2;
    return w > 0.05 && w < 0.97 && Math.abs((o.x - e.x) * dy - (o.y - e.y) * dx) / Math.sqrt(l2) < 1.6;
  });
};
/** A throw at the floor with somebody standing there: over him instead, with the same hands. */
export const overHim = (move: string): string => (move === "p_bounce" ? "p_over" : move === "p_bounce1" ? "p_hook" : move);
export const passFlip = (move: string, side: number) => (Math.abs(side) < 0.6 ? false : TO_RIGHT.has(move) ? side > 0 : side < 0);
/** Which catch. `up`: he is off the floor for it, or bringing a rebound down. `side` as above. */
export const takePool = (e: Ent, o: { up: boolean; got: boolean; side: number; going: number }): Pool => (o.up ? "takeUp" : o.got ? "got" : Math.abs(o.side) > 0.6 ? "takeSide" : o.going > 7 ? "takeRun" : big(e.pl) ? "takeBig" : "take");
/** Which catch in the park, by what is going on round him: up off the floor he scoops it, with a man on him he turns it away, and with nobody near
 *  he takes it ready to shoot. One to the side of him, up high or on the run is caught as it has to be. */
export function parkTake(plain: Pool, e: Ent, m: Moment, floor: boolean): Pool {
  if (plain !== "take" && plain !== "takeBig" && !(plain === "takeRun" && floor)) return plain;
  if (floor) return "takeFloor";
  if (m.press < 4.5) return big(e.pl) ? "takeTightBig" : "takeTight";
  return m.press > 9 ? "takeOpen" : plain;
}
/** Drawn for a ball coming from his left. */
export const LEFTWARD = new Set(["c_side", "c_wide", "c_back", "c_run"]);
/** Both hands go to the ball. */
export const TWO_HANDS = new Set<string>(["r_two", "r_snatch", "r_wide", "r_outlet", "k_reject", "k_pin2"]);
/** A jump at a shot, as the game tells it: from behind or not, and how many steps until his hand is where the ball will be. What came of
 *  it is only known then. */
export interface Rise {
  chase: boolean;
  /** Told only as the ball is on its way to being knocked away (rules without `stunts`). */
  knock?: boolean;
  hit: number;
  t: number;
  res: string | null;
  shown: boolean;
}
/** Is this a jump of his (at a shot, for a rebound, a block) that he is only still held in? `up`: he is in the air. In the air with the ball it is over as well: it was given
 *  to him up there, after a basket, and nothing else he does ever took that pose from him. He stood through a whole check with both arms up. (What he does WITH somebody,
 *  the check, a word, is no jump: k_ too, and not meant.) */
export const armsLeftUp = (on: string | null, up: boolean, has: boolean): boolean => !!on && (!up || has) && /^([gr]_|k_(up|by|foul|reject|slap|tip|seats)$)/.test(on);
/** Steps he is in the air, the frame his hand is on the ball, and how many steps a ball is held on the glass. */
export const RISE = { steps: 28, hand: 9, pin: 10 } as const;
/** Which frame of a jump he is drawn at, `t` steps after he left the floor: hand on ball at `hit`, whenever that is, and down at 28.
 *  m1, m3: the frames he leaves the floor and lands at. */
export function riseAt(t: number, hit: number, m1: number, m3: number, pin = false): number {
  const h = Math.max(4, Math.min(RISE.steps - 4, hit));
  // (On the glass his arm stays up as long as the ball does, and comes down with it after.)
  if (pin && t >= h) return Math.min(m3 + 3, RISE.hand + Math.min(5, (t - h) / 2) + Math.max(0, t - h - RISE.pin) * 0.6);
  return t < h ? m1 + ((RISE.hand - m1) * t) / h : RISE.hand + (m3 - RISE.hand) * Math.min(1, (t - h) / (RISE.steps - h));
}
/** What he does from there, by its result: a pool of moves, one move, or null = nothing came of it, and he goes on as he was. */
export const riseTo = (r: Rise): Pool | "k_reject" | "k_by" | "k_foul" | null =>
  r.res === "reject" ? "k_reject" : r.res === "pin" ? "chasePin" : r.res === "swat" ? (r.chase ? "chase" : "swatBig") : r.chase && r.res === "by" ? "k_by" : r.chase && r.res === "foul" ? "k_foul" : null;
/** Steps a man has to be out of it for a fall to be a fall: any less, and he would be running before he was up. */
export const DOWN = 46;
/** Which frame of a fall he is drawn at, `t` steps into a time on the floor of `T`: down by the 14th step, and up in the last 24. `n` frames,
 *  on the floor from frame `m`. */
export function fallAt(t: number, T: number, n: number, m: number): number {
  const up = Math.max(T * 0.55, T - 24), low = Math.min(14, T * 0.35), stay = m + (n - 1 - m) * 0.4;
  return t < low ? (m * t) / low : t < up ? m + ((stay - m) * (t - low)) / Math.max(1, up - low) : stay + (n - 1 - stay) * Math.min(1, (t - up) / Math.max(1, T - up));
}
/** The man it was done to. */
export const lostTo = (how: string): string => (how === "reject" ? "v_back" : how === "pin" ? "v_pinned" : "v_strip");
/** Held stances, that the game's clock runs. */
export const HELD = new Set<string>([...POOLS.up, ...POOLS.box, "h_face", "h_face2"]);

/** Who a move has beaten. Mostly the man guarding him; but the defense may have switched in the same step, and then it is the one who has lost his
 *  feet over it, not the one who has just taken over. (`stun` runs down by one in the step it is given.) */
export function beatenMan(h: { man: number; side: number; x: number; y: number }, beat: number, ents: readonly { i: number; side: number; stun: number; x: number; y: number }[]): number {
  const mine = ents[h.man];
  const hit = (o: { stun: number }) => o.stun >= beat - 1;
  if (beat < 4 || (mine && hit(mine))) return h.man;
  let [best, far] = [h.man, 9];
  for (const o of ents) {
    const d = Math.hypot(o.x - h.x, o.y - h.y);
    if (o.side !== h.side && hit(o) && d < far) [best, far] = [o.i, d];
  }
  return best;
}
