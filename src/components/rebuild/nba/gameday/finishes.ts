/**
 * Which dunk, layup or jump shot a man does. Every one of them fits the game's own takeoff and release, so this only changes how
 * it looks, never whether it goes in.
 *
 * Both phones in an online game have to show the same one, so the choice rests only on what both already have: what
 * has happened (the game's events, with their steps) and who he is. Never Math.random, and never where he is or how fast
 * he goes, which differ a little from phone to phone: `twoPhones` leaves the side of the floor out of it.
 */
import { hookOf } from "./post-moves";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Ent, Ev, MoveKind, PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { Foot, ShotKind } from "@/lib/rebuild/nba/play/shot";
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { BASKETBALL, fit, gradeOf, hoopSkills, type Skills } from "../../gameday/fit";

/** How good he is at everything (arcade: gameday/fit.ts). */
export const skillsOf = (p: PPlayer): Skills => hoopSkills(p, fineOf(p) as unknown as Record<string, number>);

/** What was going on when he went up. */
export interface Scene {
  /** The park: his team is on fire, and how far out he went up from (feet). */
  fire?: boolean;
  /** It came to him off the glass. */
  glass?: boolean;
  from?: number;
  kind: ShotKind;
  /** The game step he went up on. */
  n: number;
  /** Degrees off straight down the middle (90 = along the baseline), and whether he came from his own right. */
  wide: number;
  right: boolean;
  /** Caught at the rim; off an offensive rebound; just got the ball (no run at it); the other way after a stop. */
  oop: boolean;
  /** The ball is over his head as he starts: he has only just taken it out of the air. */
  high?: boolean;
  put: boolean;
  quick: boolean;
  fast: boolean;
  /** The dribble move he has just made, if any. */
  move: MoveKind | null;
  /** And it left his man behind. */
  clean?: boolean;
  /** Between him and the rim, or right on him, stands a man a good deal taller than he is (never told online: a place differs by a hair). */
  tall?: boolean;
  /** From way out (only where one phone decides: the other one is not told how far). */
  far?: boolean;
  /** The biggest moment there is: all alone on a fast break, or the last seconds of a close game. */
  peak?: boolean;
  /** The steps the game has him taking. */
  foot?: Foot | undefined;
  /** A man is under the rim in his way, taller than him or close enough to reach. */
  under?: boolean;
  /** One phone decides (not online): the steps have more than one way of ending then. */
  alone?: boolean;
}
export interface Finish {
  id: Move;
  /** Flipped left to right. */
  mirror: boolean;
  /** Seconds he hangs on the rim if it goes in, and with which hands. */
  hang: number;
  both: boolean;
}

interface Row {
  id: Move;
  /** How often: 0 = not him, not now. */
  w: (p: PPlayer, s: Scene) => number;
  /** It ends in his left hand as made. */
  left?: true;
  both?: true;
  /** The longest he hangs on it. */
  hang?: number;
}
const big = (p: PPlayer) => p.ht >= 81;
const small = (p: PPlayer) => p.ht <= 76;
const when = (yes: boolean, w: number, no = 0) => (yes ? w : no);

export const DUNKS: Row[] = [
  { id: "d_one", w: () => 2.6, hang: 0.25 },
  { id: "d_two", w: (p, s) => when(big(p), 3, 1.7) * when(s.fast, 0.8, 1), both: true, hang: 0.6 },
  { id: "d_toma", w: (p, s) => when(p.a.ath >= 76, 1.8, 0.25) * when(s.fast, 1.8, 1) * when(s.quick, 0.3, 1), hang: 0.4 },
  { id: "d_wind", w: (p, s) => when(p.a.ath >= 84, 1.4) * when(s.fast, 2.4, 0.7) * when(s.quick, 0, 1) },
  { id: "d_rev", w: (p, s) => when(p.a.ath >= 72, 1.3, 0.2) * when(s.wide > 40, 1.9, 0.8), both: true, hang: 0.35 },
  { id: "d_cradle", w: (p, s) => when(p.a.ath >= 80 && !big(p), 1.5) * when(s.fast, 1.8, 0.8) * when(s.quick, 0, 1), hang: 0.25 },
  { id: "d_clutch", w: (p, s) => when(p.a.ath >= 70, 1.5, 0.4) * when(s.fast, 1.5, 1), both: true, hang: 0.45 },
  { id: "d_base", w: (p, s) => when(s.wide > 48, 3.4, 0.5) * when(big(p), 0.6, 1), hang: 0.2 },
  { id: "d_stand", w: (p, s) => when(big(p), 1.8, 0.2) * when(s.quick, 3, 0.5) * when(s.fast, 0, 1), both: true, hang: 0.3 },
  { id: "d_round", w: (p, s) => when(p.a.ath >= 68, 1.5, 0.5) * when(s.quick, 0.5, 1), hang: 0.4 },
  { id: "d_glide", w: (p, s) => when(p.a.ath >= 74 && p.ht <= 82, 1.7, 0.2) * when(s.fast, 1.8, 1) * when(s.quick, 0, 1), hang: 0.2 },
];
/** The ones he does with both hands. */
const BOTH = new Set(["d_axe", "d_eagle", "d_cannon", "d_hammer", "d_split", "d_knees", "d_drop", "d_puttwo", "d_ooptwo", "d_swing", "d_gallop"]);
/** The arcade's own, from the pack nba-dunks (scripts/athlete/anim/arcade_dunks.py): only with that set in. */
const SHOW = (
  [
    ["d_poster", (p, s) => when(p.a.ath >= 72, 2, 0.4) * when(s.quick, 0.6, 1), 0.45],
    ["d_torch", (p, s) => when(p.a.ath >= 74, 1.8, 0.2) * when(s.fast, 1.8, 1), 0.3],
    ["d_walk", (p, s) => when(p.a.ath >= 80 && !big(p), 1.6) * when(s.fast, 2.2, 0.6) * when(s.quick, 0, 1), 0.25],
    ["d_360", (p, s) => when(p.a.ath >= 82 && !big(p), 1.6) * when(s.fast, 2.2, 0.5) * when(s.quick, 0, 1), 0.2],
    ["d_legs", (p, s) => when(p.a.ath >= 86 && !big(p), 1.5) * when(s.fast, 2.4, 0.4) * when(s.quick, 0, 1), 0.2],
    ["d_pump", (p, s) => when(p.a.ath >= 74, 1.5, 0.3) * when(s.quick, 0.4, 1), 0.3],
    ["d_switch", (p, s) => when(p.a.hnd >= 66, 1.4, 0.2) * when(s.quick, 0.3, 1), 0.3],
    ["d_pike", (p) => when(p.a.ath >= 70, 1.4, 0.4), 0.45],
    ["d_axe", (p) => when(big(p), 2.2, 1), 0.6],
    ["d_eagle", (p) => when(big(p), 1.8, 1.2), 0.6],
    ["d_cannon", (p) => when(big(p), 1.6, 1.2), 0.55],
    ["d_hammer", (p, s) => when(big(p), 2, 1.2) * when(s.fast, 0.8, 1), 0.6],
    ["d_side", (p, s) => when(s.wide > 30, 2.2, 0.5) * when(p.a.ath >= 70, 1, 0.4), 0.3],
    ["d_scoop", (p, s) => when(p.a.ath >= 80, 1.4) * when(s.fast, 2, 0.6) * when(s.quick, 0, 1), 0.25],
    ["d_split", (p) => when(p.a.ath >= 74 && !big(p), 1.5, 0.2), 0.45],
    ["d_star", (p, s) => when(p.a.ath >= 72, 1.4, 0.3) * when(s.quick, 0.5, 1), 0.4],
    ["d_knees", (p) => when(p.a.ath >= 70, 1.3, 0.4), 0.5],
    ["d_lean", (p, s) => when(s.quick, 1.4, 1) * when(big(p), 0.4, 1.2), 0.3],
    ["d_quick", (p, s) => when(s.quick, 2.4, 0.5) * when(big(p), 0.6, 1), 0.15],
    ["d_drop", (p, s) => when(big(p), 2.4) * when(s.fast, 0, 1), 0.5],
    ["d_revone", (p, s) => when(p.a.ath >= 74, 1.2) * when(s.wide > 40, 2, 0.7) * when(s.quick, 0.4, 1), 0.25],
    ["d_cuff", (p, s) => when(p.a.ath >= 72, 1.5, 0.3) * when(s.quick, 0.2, 1), 0.4],
    ["d_late", (p, s) => when(p.a.ath >= 82, 1.6) * when(s.fast, 2, 0.6) * when(s.quick, 0, 1), 0.2],
    ["d_stretch", (p) => when(small(p), 2.6, when(big(p), 0, 0.5)), 0.1],
    ["d_mule", (p, s) => when(p.a.ath >= 72, 1.3, 0.3) * when(s.quick, 0.6, 1), 0.4],
    ["d_swing", (p) => when(big(p), 1.6, 1), 0.5],
    ["d_gallop", (p, s) => when(p.a.ath >= 74, 1.3, 0.3) * when(s.fast, 1.8, 0.7), 0.45],
  ] as [string, Row["w"], number][]
).map(([id, w, hang]): Row => ({ id: id as Move, w, hang, ...(BOTH.has(id) ? { both: true as const } : {}), ...(id === "d_switch" ? { left: true as const } : {}) }));
/** Caught in the air, and put straight back. */
const OOPS: Row[] = [
  { id: "d_oop", w: () => 3, hang: 0.45 },
  { id: "d_two", w: (p) => when(big(p), 2, 1), both: true, hang: 0.6 },
  { id: "d_rev", w: (p) => when(p.a.ath >= 76, 1.4), both: true, hang: 0.4 },
  { id: "d_toma", w: (p) => when(p.a.ath >= 80, 1.2), hang: 0.4 },
];
/** The arcade's own of those. */
const LOBS: Row[] = [
  { id: "d_ooptwo" as Move, w: (p) => when(big(p), 3, 2), both: true, hang: 0.6 },
  { id: "d_oopback" as Move, w: (p) => when(p.a.ath >= 74, 2.4, 0.4), hang: 0.4 },
  { id: "d_oopleft" as Move, w: () => 1.4, left: true, hang: 0.4 },
  { id: "d_oopside" as Move, w: (p, s) => when(s.wide > 25, 2.4, 1.2), hang: 0.4 },
];
const BACKS: Row[] = [
  { id: "d_putone" as Move, w: (p) => when(big(p), 1.6, 2.4), hang: 0.3 },
  { id: "d_putleft" as Move, w: (p) => when(p.a.ath >= 70, 1.6, 0.6), left: true, hang: 0.3 },
  { id: "d_puttwo" as Move, w: (p) => when(big(p), 3, 1.2), both: true, hang: 0.5 },
];
const PUTS: Row[] = [
  { id: "d_put", w: () => 3, hang: 0.3 },
  { id: "d_stand", w: (p) => when(big(p), 1.6, 0.8), both: true, hang: 0.4 },
  { id: "d_two", w: () => 0.9, both: true, hang: 0.5 },
];

/** A lob he lays in instead: it is over his head already (pack nba-lobs). */
const LOBLAYS = [
  { id: "l_oop", w: () => 2 },
  { id: "l_ooptip", w: (p: PPlayer) => when(big(p), 2.4, 1) },
] as unknown as Row[];
/** Those that start with the ball over his head, where a lob gets to him. */
const HIGH: Row[] = [OOPS[0]!, ...LOBS];
export const LOBBED: readonly string[] = HIGH.map((r) => r.id);
export const LAYUPS: Row[] = [
  { id: "l_over", w: () => 2 },
  { id: "l_scoop", w: (p, s) => when(big(p), 0.5, 1.6) * when(s.fast, 1.5, 1) * when(s.quick, 0.4, 1) },
  { id: "l_roll", w: (p, s) => when(p.a.ins >= 62, 1.6, 0.6) * when(s.fast, 1.6, 1) },
  { id: "l_rev", w: (p, s) => when(s.wide > 34, 2.6, 0.5) * when(big(p), 0.5, 1) },
  { id: "l_float", w: (p, s) => when(small(p), 1.8, when(big(p), 0.3, 1)) * when(s.fast, 0.3, 1) },
  { id: "l_under", w: (p, s) => 1.4 * when(s.quick, 1.5, 1) * when(s.fast, 0.3, 1) },
  { id: "l_power", w: (p, s) => when(big(p), 3, when(small(p), 0.4, 1)) * when(s.quick || s.put, 2, 1) * when(s.fast, 0.3, 1) },
  { id: "l_quick", w: (p, s) => when(big(p), 0.4, 1.4) * when(s.quick, 1.5, 1) },
  { id: "l_high", w: (p) => when(small(p), 1.7, when(big(p), 0.4, 1)) },
  { id: "l_switch", w: (p, s) => when(p.a.hnd >= 66 && !big(p), 1.3, 0.2) * when(s.quick, 0.5, 1), left: true },
];

/** The arcade's own layups (pack nba-layups, scripts/athlete/anim/arcade_layups.py). */
const LAID = (
  [
    ["l_sweep", (p, s) => when(big(p), 1.6, 1.2) * when(s.wide > 25, 1.6, 0.8)],
    ["l_hang", (p, s) => when(p.a.ath >= 74, 1.7, 0.6) * when(s.quick, 0.5, 1)],
    ["l_offer", (p, s) => when(big(p), 0.5, 1.4) * when(s.fast, 2, 0.8)],
    ["l_two", (p, s) => when(big(p), 1.8, 0.6) * when(s.quick || s.put, 1.8, 1) * when(s.fast, 0.4, 1)],
    ["l_drop", (p, s) => when(small(p), 1.5, 0.8) * when(s.fast, 0.3, 1)],
    ["l_runner", (p, s) => when(small(p), 1.6, when(big(p), 0.4, 1)) * when(s.quick, 0.5, 1)],
    ["l_duck", (p, s) => when(big(p), 0.4, 1.4) * when(s.fast, 0.7, 1)],
    ["l_sling", (p, s) => when(big(p), 0.4, 1.4) * when(s.wide > 20, 1.4, 1)],
    ["l_hide", (p, s) => when(!!s.tall, 7, when(big(p), 0.2, 0.6)) * when(s.fast, 0.6, 1)],
    ["l_blind", (p, s) => when(s.wide > 30, 2, 0.4) * when(big(p), 0.4, 1)],
    ["l_rock", (p, s) => when(p.a.hnd >= 68 && !big(p), 1.4, 0.3) * when(s.fast, 1.5, 0.8) * when(s.quick, 0.4, 1)],
    ["l_inside", () => 1.2, true],
    ["l_360", (p, s) => when(p.a.ath >= 80 && !big(p), 1.3) * when(s.fast, 1.8, 0.4) * when(s.quick, 0, 1)],
    // (Only for a man who really can.)
    ["l_bait", (p, s) => when(big(p), 0.4, 1.4) * when(s.quick, 0.6, 1) * when(s.fast, 0.6, 1), true],
    ["l_mill", (p, s) => when(p.a.ath >= 72, 1.3, 0.3) * when(s.fast, 2, 0.8) * when(s.quick, 0.3, 1)],
    ["l_wrong", (p, s) => when(big(p), 0.5, 1.5) * when(s.quick, 1.5, 1)],
    ["l_rainbow", (p, s) => when(small(p), 1.7, when(big(p), 0.4, 1)) * when(s.fast, 0.5, 1)],
    ["l_dip", (p, s) => when(p.a.ath >= 70, 1.3, 0.4) * when(s.quick, 0.5, 1)],
    // (For one who only wants it to go in.)
    ["l_careful", (p, s) => 1.3 * when(s.fast, 0.5, 1)],
    ["l_shelf", (p) => when(big(p), 1.4, 1)],
    ["l_put", (p) => when(big(p), 1.3, 1)],
    ["l_heave", (p, s) => when(big(p), 0.6, 1.1) * when(s.fast || s.quick, 1.6, 1)],
  ] as [string, Row["w"], true?][]
).map(([id, w, left]): Row => ({ id: id as Move, w, ...(left ? { left } : {}) }));
/** The ones with steps in them: only when the game gives him the time on the floor for it (shot.ts FEET). */
export const STEPS: Row[] = [
  { id: "l_euro", w: () => 1, left: true },
  { id: "l_hop", w: () => 1 },
  { id: "l_spin", w: () => 1, left: true },
];
/** The arcade's own of those: the ball stays in the hand he dribbled it with. */
const STEPPED = new Map((["l_euro", "l_hop", "l_spin"] as Move[]).map((id) => [id, { id: `${id}2` as Move, w: () => 1 } as Row]));
/** The same steps, and then in under the arm of a man a good deal taller. (After a crossover or a burst it was one drawing every single time.) */
const UNDER = new Map([["l_euro", "l_hide2"], ["l_hop", "l_hide3"]].map(([id, to]) => [id as Move, { id: to as Move, w: () => 1 } as Row]));
/** (The spin's is the first drawing of it, as it was drawn: with the ball in his other hand. Said without that it was played the wrong way round.) */
const STEP2 = new Map<string, Row>([["l_euro", { id: "l_euro3" as Move, w: () => 1 }], ["l_hop", { id: "l_hop3" as Move, w: () => 1 }], ["l_spin", STEPS.find((r) => r.id === "l_spin")!]]);
/** Career: the set he picked is his signature (see `signs`). A set with room in it still varies inside itself. */
const CHOSEN: Record<string, Move[]> = {
  one: ["d_one", "d_glide", "d_base"],
  two: ["d_two", "d_stand", "d_clutch"],
  tomahawk: ["d_toma"],
  windmill: ["d_wind"],
  fingerroll: ["l_roll"],
  euro: ["l_euro"],
  reverse: ["l_rev"],
};
/**
 * Career, arcade: the dunk or lay-up he picked is his signature and not his only one. It is always there on the biggest moment, and otherwise about every
 * second time and never twice running; in between he does something else of its kind, but never one he would have to pick to have.
 */
const signs = (p: PPlayer, s: Scene, his: readonly Move[], last: string) => !!s.peak || (!his.includes(last as Move) && roll("sign", s.n, p.id) < 0.85);
/** Something else of its kind: one hand for one hand, two for two, and none of those he could pick. */
const KINDRED = (his: readonly Move[]) => [...DUNKS, ...SHOW].filter((r) => !!r.both === !!ROW.get(his[0]!)!.both && !Object.values(CHOSEN).some((l) => l.includes(r.id)));
/** Career, with nothing special on: the plain ones, never one he would have to unlock. */
const PLAIN_LAY: Move[] = ["l_over", "l_power", "l_quick", "l_high", "l_scoop"];
/** The arcade's own that stand in for none of the sets he has to unlock (no euro, reverse, finger roll or floater). */
const FREE_LAY = new Set<string>(["l_sweep", "l_hang", "l_offer", "l_two", "l_duck", "l_hide", "l_rock", "l_inside", "l_360", "l_bait", "l_mill", "l_wrong", "l_rainbow", "l_dip", "l_careful", "l_shelf", "l_put", "l_heave"]);
const ROW = new Map([...DUNKS, ...OOPS, ...LOBLAYS, ...PUTS, ...LAYUPS, ...STEPS].reverse().map((r) => [r.id, r]));

/** A man has one jump shot, and one routine at the line, for as long as he plays. */
const FORMS: { id: Move; w: (p: PPlayer) => number }[] = [
  { id: "j_pure", w: () => 1.2 },
  { id: "j_high", w: (p) => when(p.ht >= 80, 1.6, 0.8) },
  { id: "j_sweep", w: (p) => when(big(p), 0.4, 1.2) },
  { id: "j_tuck", w: (p) => when(big(p), 0.4, 1) },
  { id: "j_push", w: (p) => when(big(p), 2.2, 0.3) },
  { id: "j_side", w: (p) => when(small(p), 1.3, 0.8) },
  { id: "j_kick", w: (p) => when(big(p), 0.3, 1) },
];
/** The arcade's own (pack nba-jumpers): more forms to be born with, and more ways to get one off. */
const MOREFORMS = (
  [
    ["j_sling", (p) => when(small(p), 1.2, 0.5)],
    ["j_heave", (p) => when(big(p), 1.2, 0.6)],
    ["j_pin", (p) => when(p.ht >= 79, 1.2, 0.7)],
    ["j_frog", (p) => when(big(p), 0.4, 1)],
    ["j_star", (p) => when(big(p), 1, 0.7)],
    ["j_heel", () => 1],
    ["j_onehand", (p) => when(small(p), 1.1, 0.6)],
    ["j_flick", (p) => when(small(p), 1.2, 0.5)],
    ["j_behind", (p) => when(p.ht >= 79, 1.1, 0.6)],
    ["j_cellar", (p) => when(big(p), 1.2, 0.6)],
    ["j_ankles", (p) => when(big(p), 0.3, 1)],
    ["j_knees", (p) => when(big(p), 0.4, 1)],
    ["j_archer", (p) => when(small(p), 1, 0.7)],
    ["j_split", (p) => when(big(p), 0.4, 1)],
    ["j_flare", () => 0.9],
    ["j_twist", (p) => when(big(p), 0.4, 0.9)],
    ["j_pose", () => 1],
    ["j_rainbow", (p) => when(small(p), 1.4, 0.4)],
  ] as [string, (p: PPlayer) => number][]
).map(([id, w]) => ({ id: id as Move, w }));
const own = (...ids: string[]) => ids as Move[];
/** What an arcade man does instead of his form when he is on the move: never what he did the last time. */
const FANCY = {
  back: own("j_step", "j_apart", "j_away", "j_room", "j_sidestep", "j_vsit"),
  spin: own("j_turn", "j_spinaway", "j_fade", "j_fadeup", "j_oneleg", "j_onelegl", "j_onelegr", "j_left", "j_right"),
  move: own("j_pull", "j_left", "j_right", "j_lean", "j_double", "j_apart", "j_into", "j_hang", "j_under", "j_sidestep", "j_onelegl", "j_onelegr"),
  far: own("j_logo", "j_heave2"),
  quick: own("j_catch", "j_snap"),
};
const LINE: Move[] = ["f_pure", "f_deep", "f_still"];
/** Career's special jump shots, and what his release does to his form. */
const SHOTS: Record<string, Move> = { fade: "j_fade", hook: "j_hook", floater: "j_run" };
const RELEASE: Record<string, Move> = { set: "j_push", quick: "j_catch", lightning: "j_high" };
const HANG0 = { hang: 0, both: false };

export const formOf = (p: PPlayer): Move => bornWith(p, FORMS);
/** Forms of one shape, as they were drawn (the basic one first, then those made like it: arcade_jumpers.py). */
const FAMILIES = [
  own("j_pure", "j_cellar", "j_ankles", "j_pose"),
  own("j_high", "j_heave", "j_pin", "j_behind", "j_rainbow"),
  own("j_tuck", "j_frog", "j_knees"),
  own("j_push", "j_star", "j_flick"),
  own("j_side", "j_sling", "j_archer", "j_twist"),
  own("j_kick", "j_heel", "j_onehand", "j_flare"),
  own("j_sweep", "j_split"),
];
/** Arcade: the two forms of his one shot, for as long as he plays: with his feet set, and off the dribble. The second is of the same shape as the first. */
export function pairOf(p: PPlayer): readonly [Move, Move] {
  const first = bornWith(p, [...FORMS, ...MOREFORMS]);
  const near = FAMILIES.find((f) => f.includes(first))!.filter((m) => m !== first);
  return [first, near[Math.floor(roll("form2", p.id) * near.length)]!];
}
function bornWith(p: PPlayer, forms: typeof FORMS): Move {
  const all = forms.map((f) => ({ id: f.id, w: f.w(p) }));
  let u = roll("form", p.id) * all.reduce((t, x) => t + x.w, 0);
  return (all.find((x) => (u -= x.w) <= 0) ?? all[0]!).id;
}
/** One of them, by how well each fits him. `u`: 0…1. */
function byFit(all: readonly Move[], u: number, p: PPlayer): Move {
  const w = all.map((m) => fit(BASKETBALL.get(m), skillsOf(p)));
  let x = u * w.reduce((a, b) => a + b, 0);
  return all.find((_, i) => (x -= w[i]!) < 0) ?? all[all.length - 1]!;
}
/** His own form, unless what he is doing calls for something else. */
function pickShot(p: PPlayer, s: Scene, righty: boolean, st: string, last = "", arcade = false): Finish {
  const me = (id: Move): Finish => ({ id, mirror: !righty, ...HANG0 });
  if (s.kind === "ft") return me(LINE[Math.floor(roll("line", p.id) * LINE.length)]!);
  if (arcade && st === "hook") return me(hookOf(roll("hook", s.n, p.id)));
  if (SHOTS[st]) return me(SHOTS[st]!);
  const h = roll("shot", s.n, p.id);
  // (A man has his own shot: one with his feet set, one off the dribble, and never the same of the two twice running.)
  const his = (): Move => {
    if (!arcade || p.cx) return formOf(p);
    const two = pairOf(p);
    const want = s.quick ? 0 : 1;
    return two[want] === last ? two[1 - want]! : two[want]!;
  };
  if (arcade && !p.cx) {
    // (Career men keep what they picked.)
    const of = s.move === "back" ? FANCY.back : s.move === "spin" ? FANCY.spin : s.move && h < 0.7 ? FANCY.move : s.far ? FANCY.far : null;
    const left = of?.filter((x) => x !== last || of.length === 1);
    if (left) return me(byFit(left, roll("fancy", s.n, p.id), p));
    // (Offline, not the catch he just shot: it came twice running.)
    if (s.quick && h < 0.5) return me(byFit(s.alone ? FANCY.quick.filter((x) => x !== last) : FANCY.quick, roll("fancy", s.n, p.id), p));
    if (!s.quick && h > 0.2) return me(his());
  }
  if (s.move === "back") return me("j_step");
  if (s.move === "spin") return me(h < 0.6 ? "j_turn" : "j_fade");
  if (s.move) return me(h < 0.65 ? "j_pull" : his());
  const own = p.cx?.an?.["jumper"];
  // (Career: he times his thumb to how it looks. The release he picked, or his own form if he has picked none, is what he gets every time.)
  if (own && RELEASE[own]) return me(RELEASE[own]!);
  if (arcade && p.cx) return me(formOf(p));
  if (s.quick) return me(h < 0.55 && !(arcade && s.alone && last === "j_catch") ? "j_catch" : his());
  // (Career: a fadeaway or a turnaround there is a post move he has to pick.)
  if (big(p) && !p.cx && h < 0.2) return me(h < 0.08 ? (arcade ? hookOf(roll("hook", s.n, p.id)) : "j_hook") : h < 0.14 ? "j_turn" : "j_fade");
  return me(h > 0.86 ? "j_pull" : his());
}

/** 0…1 out of a few words and numbers, the same on every phone. */
export function roll(...of: (string | number)[]): number {
  let h = 2166136261;
  for (const c of of.join("|")) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * What nobody could really do (pack nba-street): in the park, with his team on fire, and only from as far out as each needs. Nothing else is
 * ever picked for those, so they are seen about as often as a man gets there on fire.
 */
export const EARNED: readonly { id: string; from: number; hang: number; glass?: boolean }[] = [
  // (Thrown off the glass to himself: from anywhere. The park gives him the time up there for it a step after he is told: rules.ts, `lob` by a man on fire.)
  { id: "d_nape", from: 0, hang: 0.5, glass: true },
  { id: "d_line", from: 12.5, hang: 0.45 },
  // (Not with a foot under the rim: he needs the air for it.)
  { id: "d_wild", from: 5, hang: 0.4 },
];

/**
 * What goes on from the move that got him there: out of a spin he is still turning, a ball that went behind his back changes hands once more, a burst flies
 * far, and off a hesitation he shows it and takes it back. Arcade only, and only among those that are his anyway.
 */
export const AFTER: Readonly<Partial<Record<MoveKind, readonly string[]>>> = {
  cross: ["d_torch", "d_side", "d_poster", "d_revone", "l_hang", "l_sweep", "l_mill", "l_offer"],
  spin: ["d_360", "d_round", "d_rev", "d_late", "l_360", "l_wrong", "l_blind", "l_dip"],
  behind: ["d_switch", "d_cuff", "d_scoop", "l_switch", "l_inside", "l_rock"],
  between: ["d_legs", "d_pump", "d_switch", "l_bait", "l_rock", "l_duck"],
  burst: ["d_glide", "d_walk", "d_gallop", "d_toma", "l_roll", "l_runner", "l_heave"],
  hesi: ["d_pump", "d_clutch", "d_axe", "l_hang", "l_bait", "l_float", "l_drop"],
  inout: ["d_cradle", "d_wind", "d_scoop", "l_scoop", "l_duck", "l_offer"],
};
/** How much likelier those are: after any move, and after one that left his man behind. */
export const FITS = { move: 4, clean: 30 } as const;

/** The pick. `not` = what he, and the game, did last (newest first): not again if there is anything else. */
export function pickFinish(p: PPlayer, s: Scene, righty: boolean, st = "", not: readonly string[] = [], arcade = false): Finish {
  if (s.kind === "jumper" || s.kind === "ft") return pickShot(p, s, righty, st, not[0], arcade);
  const earned = arcade && s.fire && s.kind === "dunk" && !p.cx?.an?.["dunk"] && !!s.glass === s.oop ? EARNED.find((x) => !!x.glass === s.oop && (s.oop || s.from! >= x.from)) : undefined;
  if (earned) return { id: earned.id as Move, mirror: !righty, hang: earned.hang * (big(p) ? 1.15 : 1), both: !!earned.glass };
  const his = CHOSEN[st];
  const rest = arcade && !!p.cx && !s.foot && !!his && !s.oop && !signs(p, s, his.map((m) => STEPPED.get(m)?.id ?? m), not[0] ?? "");
  const set = s.foot ? ([`l_${s.foot}`] as Move[]) : rest ? undefined : his;
  // (Two ways to finish each of the steps; `not` sees that neither comes twice running.)
  const more = arcade && s.alone && s.foot ? STEP2.get(`l_${s.foot}`) : undefined;
  // (Under a tall man they take turns with the one that goes in under his arm: that one, then one of the two, then that one again.)
  const under = arcade && s.foot && s.tall && !p.cx ? UNDER.get(`l_${s.foot}` as Move) : undefined;
  const theirs = [STEPPED.get(`l_${s.foot}` as Move)?.id, more?.id], was = under && not.find((x) => x === under.id || theirs.includes(x as Move));
  const his2 = under && was !== under.id && (was || roll("arm", s.n, p.id) < 0.5) ? under : undefined;
  const rows = his2 ? [his2] : more ? [STEPPED.get(`l_${s.foot}` as Move)!, more] : rest && s.kind === "dunk" ? KINDRED(his!) : set ? set.map((id) => (arcade && STEPPED.get(id)) || ROW.get(id)!) : s.kind === "layup" && s.oop && arcade ? LOBLAYS : s.kind === "layup" ? (p.cx ? [...PLAIN_LAY.map((id) => ROW.get(id)!), ...(arcade ? LAID.filter((r) => FREE_LAY.has(r.id)) : [])] : arcade ? [...LAYUPS, ...LAID] : LAYUPS) : s.oop ? (arcade ? (s.high ? HIGH : [...OOPS, ...LOBS]) : OOPS) : s.put ? (arcade ? [...PUTS, ...BACKS] : PUTS) : arcade ? [...DUNKS, ...SHOW] : DUNKS;
  // (A lay-up shows what kind of finisher he is; and a poor one has only a few, so he may do one again.)
  const skill = arcade ? skillsOf(p) : undefined;
  const laid = arcade && !set && s.kind === "layup" && !s.oop;
  if (laid && (skill?.of["layup"] ?? 1) < 0.35) not = not.slice(0, 1);
  // Everybody leans to a few of his own.
  const at = rows.map((r) => ({ r, w: (set ? 1 : r.w(p, s)) * (!arcade ? 1 : laid ? gradeOf(BASKETBALL.get(r.id)?.[1] ?? 0, skill) : fit(BASKETBALL.get(r.id), skill)) * (0.45 + 1.4 * roll(p.id, r.id)) }));
  let open = at.filter((x) => x.w > 0);
  for (let k = not.length; k > 0; k--) {
    const fresh = open.filter((x) => !not.slice(0, k).includes(x.r.id));
    if (fresh.length) {
      open = fresh;
      break;
    }
  }
  const next = arcade && s.move && !set && !s.oop && !s.put ? AFTER[s.move] : undefined;
  if (next) open = open.map((x) => (next.includes(x.r.id) ? { ...x, w: x.w * (s.clean ? FITS.clean : FITS.move) } : x));
  let u = roll("finish", s.n, p.id) * open.reduce((t, x) => t + x.w, 0);
  let r = (open.find((x) => (u -= x.w) <= 0) ?? open[open.length - 1] ?? at[0]!).r;
  // With a tall one in the way he slings it up from his hip, about one time in four; never twice running.
  if (laid && s.under && not[0] !== "l_sling" && roll("under", s.n, p.id) < 0.25) r = LAID.find((x) => (x.id as string) === "l_sling") ?? r;
  // A dunk is his strong hand; a layup is the outside one, if he has a second one worth using.
  const right = s.kind === "dunk" || p.a.hnd < 60 || s.wide < 12 ? righty : s.right;
  const h = roll("hang", s.n, p.id);
  return { id: r.id, mirror: right === !!r.left, hang: s.kind === "dunk" && r.hang && h > 0.4 ? r.hang * (0.55 + 0.75 * (h - 0.4)) * (big(p) ? 1.15 : 1) : 0, both: !!r.both };
}

/** Steps a move has to cost his man to have left him behind. */
const CLEAN = 12;

/** Follows a game's events and says what each finish is. One for each court. */
export class Finishes {
  /** An online game: only what is exactly the same on both phones counts. */
  twoPhones = false;
  /** Steps when each man last: got the ball, took an offensive rebound, was thrown a lob, made a dribble move. */
  private got: number[] = [];
  private reb: number[] = [];
  private lob: number[] = [];
  private glass: number[] = [];
  /** When a lob last got to him, high over his head. */
  private high: number[] = [];
  private moved: { n: number; k: MoveKind; clean: boolean }[] = [];
  /** The last time the ball went the other way off a stop. */
  private stop = -9999;
  private his = new Map<string, string[]>();
  private shot = new Map<string, string>();
  /** The last shot each man took straight off a catch. */
  private caught = new Map<string, string>();
  private all: string[] = [];

  see(ev: Ev, ents: readonly Ent[], righty: (i: number) => boolean, arcade = false, fire = false, /** The last seconds of a close game. */ tight = false): Finish | null {
    if (ev.k === "pass") {
      this.got[ev.to] = ev.n;
      this.lob[ev.to] = ev.lob ? ev.n : -9999;
    } else if (ev.k === "lob") this.high[ev.e] = ev.n;
    else if (ev.k === "glass") this.got[ev.to] = this.lob[ev.to] = this.glass[ev.to] = ev.n;
    else if (ev.k === "reb") {
      this.got[ev.e] = ev.n;
      if (ev.off) this.reb[ev.e] = ev.n;
    }
    if (ev.k === "move") this.moved[ev.e] = { n: ev.n, k: ev.move, clean: ev.beat >= CLEAN };
    else if (ev.k === "flip") this.stop = ev.live ? ev.n : -9999;
    if (ev.k !== "gather") return null;
    const e = ents[ev.e];
    if (!e) return null;
    const ago = (l: (number | undefined)[]) => ev.n - (l[ev.e] ?? -9999);
    const dx = e.x - CT.rimX;
    const mv = this.moved[ev.e];
    const two = this.twoPhones;
    const angle = two ? roll("side", ev.n) * 75 : (Math.abs(Math.atan2(dx, Math.max(0.01, e.y - CT.rimY))) * 180) / Math.PI;
    const s: Scene = {
      kind: ev.kind,
      n: ev.n,
      wide: angle,
      right: two ? (roll("hand", ev.n) < 0.7) === righty(ev.e) : dx > 0,
      // (Laid in: only if he went up with it there and then. Brought down first, it is a layup like any other.)
      oop: ago(this.lob) < 90 && (ev.kind === "dunk" || (ev.kind === "layup" && ago(this.high) < 4)),
      high: ago(this.high) < 4,
      put: ago(this.reb) < 60,
      quick: ago(this.got) < 50,
      fast: ev.n - this.stop < 330,
      // (On his way in it is still that move a while longer than for a shot out there.)
      move: mv && ev.n - mv.n < (arcade && (ev.kind === "dunk" || ev.kind === "layup") ? 115 : 75) ? mv.k : null,
      clean: !!mv?.clean,
      tall: arcade && !this.twoPhones && ents.some((o) => o.side !== e.side && o.stun <= 0 && !(o.down ?? 0) && o.pl.ht >= e.pl.ht + 4 && Math.hypot(o.x - e.x, o.y - e.y) < 6.5),
      foot: e.shot?.foot,
      fire,
      glass: ago(this.glass) < 90,
      // (Online the two phones don't have everybody in exactly the same place, so neither asks.)
      alone: !two,
      under: arcade && !two && ev.kind === "layup" && ents.some((o) => o.side !== e.side && o.stun <= 0 && Math.hypot(o.x - CT.rimX, o.y - CT.rimY) < 8 && (o.pl.ht > e.pl.ht || Math.hypot(o.x - e.x, o.y - e.y) < 5)),
      from: two ? 0 : (e.shot?.read.dist ?? 0),
      peak: arcade && !two && !!e.pl.cx && (tight || (ev.n - this.stop < 330 && ents.every((o) => o.side === e.side || Math.hypot(o.x - e.x, o.y - e.y) > 9))),
    };
    if (ev.kind === "jumper" || ev.kind === "ft") {
      const f = pickFinish(e.pl, { ...s, far: !two && (e.shot?.read.dist ?? 0) > 27 }, righty(ev.e), e.shot?.st, [(arcade && s.quick && !two ? this.caught.get(e.pl.id) : undefined) ?? this.shot.get(e.pl.id) ?? ""], arcade);
      this.shot.set(e.pl.id, f.id);
      // (Off a catch it is the last of those that he doesn't do again, whatever he shot in between: offline.)
      if (s.quick) this.caught.set(e.pl.id, f.id);
      return f;
    }
    const mine = this.his.get(e.pl.id) ?? [];
    const f = pickFinish(e.pl, s, righty(ev.e), e.shot?.st, [...mine.slice(0, 2), ...this.all.slice(0, 3), ...mine.slice(2)], arcade);
    this.his.set(e.pl.id, [f.id, ...mine].slice(0, 4));
    this.all = [f.id, ...this.all].slice(0, 3);
    return f;
  }
}
/** Nobody said which (the bench, a phone that joined in the middle of one). */
export const plainFinish = (p: PPlayer, kind: ShotKind, righty: boolean, st = "", foot?: Foot): Finish => pickFinish(p, { kind, n: 0, wide: 0, right: righty, oop: false, put: false, quick: false, fast: false, move: null, foot }, righty, st);
