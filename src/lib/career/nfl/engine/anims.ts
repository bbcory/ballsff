/**
 * Career · Football · animation sets. A slot is one move (his juke, his throwing motion, his touchdown dance); a set
 * is one version of it. Ratings gate a set, he picks which open one he uses, and the game engine draws it
 * (rebuild/gameday/stage3d.ts, the `v` of a Rig's move). Sets change how a move LOOKS, never what it does: what a
 * juke is worth is ratings and badges.
 *
 * Every set here was looked at in a recorded strip of frames before it went in (scripts/clips.md says how).
 * Fewer that look right beat more that look stiff: hurdles are left out until the engine has a hurdle to go with them.
 */
import type { AnimSet, CareerPlayer, FootballPos, Ratings } from "../../contract";
import { sliceOk } from "../../pie";

/** A set, plus who it is for and the engine's name for it ("" = the plain one). */
export type FootballAnim = AnimSet & { positions: FootballPos[]; v: string };

const RUN: FootballPos[] = ["QB", "RB", "WR", "TE"];
const BALL: FootballPos[] = ["RB", "WR", "TE"];
const RUSH: FootballPos[] = ["EDGE", "LB"];
const DEF: FootballPos[] = ["EDGE", "LB", "CB", "S"];
const COVER: FootballPos[] = ["LB", "CB", "S"];
const ALL: FootballPos[] = ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"];

const set = (slot: string, slotName: string, v: string, name: string, positions: FootballPos[], need: Ratings = {}, more: Partial<AnimSet> = {}): FootballAnim => ({ id: `${slot}-${v || "plain"}`, slot, slotName, name, need, positions, v, ...more });

export const ANIMS: FootballAnim[] = [
  // ---- with the ball
  set("juke", "Juke", "", "Side step", RUN),
  set("juke", "Juke", "jab", "Jab step", RUN, { elu: 72 }),
  set("juke", "Juke", "dead", "Dead leg", RUN, { elu: 82, agi: 76 }, { slice: { any: ["shift", "run", "yac", "move"], pct: 20 } }),
  set("juke", "Juke", "hesi", "Hesitation", RUN, { elu: 90, agi: 84 }, { slice: { any: ["shift", "run", "yac", "move"], pct: 30 } }),
  set("spin", "Spin", "", "Spin", RUN),
  set("spin", "Spin", "tight", "Tight spin", RUN, { agi: 80 }, { slice: { any: ["shift", "run", "yac", "move", "agi"], pct: 20 } }),
  set("spin", "Spin", "jump", "Jump spin", BALL, { agi: 90, elu: 84 }, { slice: { any: ["shift", "yac", "move"], pct: 30 }, body: { maxWt: 225 } }),
  set("power", "Power move", "", "Lower the shoulder", RUN),
  set("power", "Power move", "stiff", "Stiff arm", BALL, { str: 78 }, { slice: { any: ["power", "yac", "move", "str"], pct: 30 } }),
  set("dive", "Dive", "", "Dive", RUN),
  set("dive", "Dive", "leap", "Over the top", RUN, { agi: 80, spd: 78 }, { slice: { any: ["shift", "power", "run", "yac", "spd", "agi"], pct: 30 } }),
  // ---- catching
  set("catch", "Catch", "", "Two hands", BALL),
  set("catch", "Catch", "show", "One hand", BALL, { cth: 86 }, { slice: { any: ["hands", "jump", "catch"], pct: 30 } }),
  set("catch", "Catch", "high", "High point", ["WR", "TE"], { cit: 84 }, { slice: { any: ["jump"], pct: 30 }, body: { minHt: 73 } }),
  set("catch", "Catch", "toe", "Toe drag", ["WR", "TE"], { agi: 82, cth: 80 }, { slice: { any: ["hands", "jump", "route"], pct: 30 } }),
  // ---- throwing
  set("throw", "Throwing motion", "", "Over the top", ["QB"]),
  set("throw", "Throwing motion", "quick", "Quick release", ["QB"], { ths: 80 }, { slice: { any: ["acc", "mind"], pct: 30 } }),
  set("throw", "Throwing motion", "sidearm", "Sidearm", ["QB"], { tor: 84 }, { slice: { any: ["run"], pct: 30 } }),
  set("throw", "Throwing motion", "cannon", "Full windup", ["QB"], { thp: 90 }, { slice: { any: ["arm"], pct: 30 } }),
  // ---- defense
  set("rush", "Pass-rush move", "", "Rip", RUSH),
  set("rush", "Pass-rush move", "swim", "Swim", RUSH, { prf: 78 }, { slice: { any: ["fin", "blitz"], pct: 20 } }),
  set("rush", "Pass-rush move", "bull", "Bull rush", ["EDGE"], { prp: 80, str: 78 }, { slice: { any: ["pow"], pct: 30 } }),
  set("rush", "Pass-rush move", "spin", "Spin move", RUSH, { prf: 88, agi: 80 }, { slice: { any: ["fin", "blitz"], pct: 40 } }),
  set("tackle", "Tackle", "", "Diving tackle", DEF),
  set("tackle", "Tackle", "wrap", "Wrap up", DEF, { tak: 76 }),
  set("tackle", "Tackle", "hit", "Big hit", DEF, { tak: 84, str: 78 }, { slice: { any: ["run", "thump", "box", "press", "pow"], pct: 30 } }),
  set("cover", "Play on the ball", "", "One hand", COVER),
  set("cover", "Play on the ball", "two", "Two hands", COVER, { bsk: 80 }, { slice: { any: ["ball", "center", "cover", "zone", "mind"], pct: 30 } }),
  // ---- free
  set("td", "Touchdown", "", "Spike", ALL, {}, { free: true }),
  set("td", "Touchdown", "flex", "Flex", ALL, {}, { free: true }),
  set("td", "Touchdown", "dance", "Dance", ALL, {}, { free: true }),
  set("td", "Touchdown", "point", "Point to the sky", ALL, {}, { free: true }),
  set("td", "Touchdown", "salute", "Salute", ALL, {}, { free: true }),
];

const BY = new Map(ANIMS.map((a) => [a.id, a]));
const open = (a: FootballAnim, p: Pick<CareerPlayer, "now" | "body" | "pos" | "pie">) =>
  sliceOk(a, p.pie) && a.positions.includes(p.pos as FootballPos) && Object.entries(a.need).every(([k, v]) => (p.now[k] ?? 0) >= v) && p.body.ht >= (a.body?.minHt ?? 0) && p.body.wt <= (a.body?.maxWt ?? 999) && p.body.wt >= (a.body?.minWt ?? 0);

const hard = (a: FootballAnim) => Object.values(a.need).reduce((n, v) => n + v, 0);
/** What the engine draws for him: slot → version. A pick he no longer has the ratings for falls back to the plain one. */
export function animsOf(p: Pick<CareerPlayer, "now" | "body" | "pos" | "anims" | "pie">): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [slot, id] of Object.entries(p.anims ?? {})) {
    const a = BY.get(id);
    if (a && a.slot === slot && a.v && open(a, p)) out[slot] = a.v;
    else if (a && p.pie?.open) {
      // Until the one he picked opens, the best he can do already.
      const best = ANIMS.filter((x) => x.slot === slot && x.v && !x.free && open(x, p)).sort((x, y) => hard(y) - hard(x))[0];
      if (best) out[slot] = best.v;
    }
  }
  return out;
}

/** Markers for the builder's sliders: which set opens at which rating. */
export function animUnlocks(pos: FootballPos, k: string): { at: number; kind: "animation"; label: string }[] {
  return ANIMS.filter((a) => a.positions.includes(pos) && Object.keys(a.need)[0] === k).map((a) => ({ at: a.need[k] as number, kind: "animation" as const, label: `${a.name} (${a.slotName.toLowerCase()})` }));
}
