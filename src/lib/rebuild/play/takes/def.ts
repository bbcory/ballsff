/**
 * The defense's takeovers. The four that several positions share keep the rule they always had, the built-in edge of the ability itself (sim.ts asks for `ab`: enforcer, lockdown, hawk,
 * wrecker), so none of them changes a number here (Ball Hawk waits for his pick: `moment`). What they have now is a name that says what they do, and a moment one can see (stage3d.ts `shows`): the engine says it with
 * `star:<id>` and `won:<id>:<move>`.
 */
import { PICKED, type TakeRule } from "./rule";

type Shared = "enforcer" | "lockdown" | "hawk" | "wrecker";
/** The edge rusher's own. */
type Edge = "corner" | "untouchable" | "bull" | "collapse" | "unblockable" | "stuffer" | "noyards" | "neverquits" | "second" | "fresh" | "droprob" | "ninth";
export type DefTake = Shared | Edge;

/** By row: edge rusher (run, drop, fin), linebacker (thump, cover, blitz), corner (man, ball), safety (box, match, center). */
export const DEF_IDS: Record<string, DefTake> = {
  "main.run": "enforcer",
  "main.thump": "enforcer",
  "main.box": "enforcer",
  "main.cover": "lockdown",
  "main.man": "lockdown",
  "main.match": "lockdown",
  "main.drop": "hawk",
  "main.ball": "hawk",
  "main.center": "hawk",
  "main.fin": "wrecker",
  "main.blitz": "wrecker",
  // Edge rusher.
  "hot.fin": "corner",
  "pure.fin": "untouchable",
  "main.pow": "bull",
  "hot.pow": "collapse",
  "pure.pow": "unblockable",
  "hot.run": "stuffer",
  "pure.run": "noyards",
  "main.motor": "neverquits",
  "hot.motor": "second",
  "pure.motor": "fresh",
  "hot.drop": "droprob",
  "pure.drop": "ninth",
};
export const DEF_LINES: Record<DefTake, string> = {
  enforcer: "Your tackles hold, and nobody runs you over easily. The wrong tackle still misses",
  lockdown: "Your man has a hard time shaking you on his cut. A double move or a perfect ball still beats you",
  hawk: "Get to the ball and you hang on to it. Out of reach is still out of reach",
  wrecker: "You are off the ball first, and the right swipe frees you sooner. The wrong one still stalls you",
  corner: "Win with speed and you bend low, straight at the quarterback. A quick throw still beats you",
  untouchable: "Once you are past your man nobody else gets hold of you. You have to win the first one",
  bull: "Win with the bull and your man goes back and back. A quick throw ends it",
  collapse: "Win and the quarterback has no room to step up into. He can still throw first",
  unblockable: "A second blocker hardly slows you. You still have to beat the first",
  stuffer: "On a run, the inside swipe shoots you through the gap. On a pass it leaves you inside",
  noyards: "A runner can't get around you to the outside. Inside of you there is room",
  neverquits: "A lost swipe costs you no wait, you go again at once. A quick throw beats that too",
  second: "Miss with a dive and you are up again at once. If he is far gone he is gone",
  fresh: "Chasing somebody down, you are never the slower man. A head start stays a head start",
  droprob: "Drop back and the quarterback doesn't see you until the ball is gone. He can still throw elsewhere",
  ninth: "Your jump covers two receivers who are close together. Deep or outside, nobody is there",
};
export const EDGE = {
  corner: { gain: 0.25, fast: 1.1, secs: 1.1 },
  /** Times the push of the bull. */
  bull: { long: 1.8, hard: 1.15 },
  collapse: 1.6,
  /** Times how long a second blocker holds him. */
  unblockable: 0.35,
  stuffer: { gain: 0.45, inside: -0.1 },
  /** Yards more of reach at a man who goes outside of him. */
  noyards: 0.4,
  neverquits: 0.12,
  /** Seconds on the ground after a dive that missed. */
  second: 0.3,
  /** No faster than this much of his own speed, whoever he is after. */
  fresh: 1.14,
  ninth: 6,
} as const;
/** He has beaten his blocker on this down. */
const past = (m: Record<string, number>) => (m["past"] ?? 0) > 0;
const wins = (x: { right: boolean; gain: number; wait: number }, sim: { t: number; takeMemo: Record<string, number> }) => {
  if (x.right) sim.takeMemo["past"] = sim.t;
  return x;
};
export const DEF_RULES: Record<DefTake, TakeRule> = {
  enforcer: {},
  lockdown: {},
  hawk: { moment: PICKED },
  wrecker: {},
  corner: {
    swipe: (x, { sim }) => {
      if (!x.right || x.move !== 2 || x.run) return x;
      sim.takeMemo["bend"] = sim.t;
      return { ...x, gain: x.gain + EDGE.corner.gain };
    },
    chase: (k, { sim }) => (sim.phase === "live" && sim.t - (sim.takeMemo["bend"] ?? -9) < EDGE.corner.secs ? k * EDGE.corner.fast : k),
  },
  untouchable: { swipe: (x, { sim }) => wins(x, sim) && x, picked: (secs, { sim }) => (past(sim.takeMemo) ? 0 : secs) },
  bull: { bull: EDGE.bull },
  collapse: { swipe: (x, { sim }) => wins(x, sim) && x, walls: ({ sim }) => sim.t - (sim.takeMemo["past"] ?? -9) < EDGE.collapse },
  unblockable: { picked: (secs) => secs * EDGE.unblockable },
  stuffer: { swipe: (x) => (x.move !== 1 ? x : x.run ? (x.right ? { ...x, gain: x.gain + EDGE.stuffer.gain } : x) : { ...x, gain: x.gain + EDGE.stuffer.inside }) },
  noyards: {
    // (Outside: farther from the middle of the field than he is, and going that way.)
    reach: (c, { sim, me }) => {
      const side = Math.sign(me.x - sim.qb.sx) || 1;
      return sim.phase === "run" && (c.x - me.x) * side > 0 && c.vx * side > 1 ? EDGE.noyards : 0;
    },
  },
  neverquits: { swipe: (x) => (x.right ? x : { ...x, wait: EDGE.neverquits }) },
  second: { up: (secs) => Math.min(secs, EDGE.second) },
  fresh: {
    chase: (k, { sim, me }) => {
      const c = sim.carrier() ?? (sim.scramble ? sim.qb : null);
      return c && c.side === "o" && Math.hypot(c.x - me.x, c.y - me.y) > 1.5 ? Math.max(k, Math.min(EDGE.fresh, c.top / me.top)) : k;
    },
  },
  droprob: { unseen: ({ sim, me }) => sim.phase === "live" && me.pose !== "rush" && !me.blk },
  ninth: { jumps: EDGE.ninth },
};
