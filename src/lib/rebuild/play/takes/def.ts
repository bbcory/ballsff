/**
 * The defense's takeovers. The four that several positions share keep the rule they always had, the built-in edge of the ability itself (sim.ts asks for `ab`: enforcer, lockdown, hawk,
 * wrecker), so none of them changes a number here (Ball Hawk waits for his pick: `moment`). What they have now is a name that says what they do, and a moment one can see (stage3d.ts `shows`): the engine says it with
 * `star:<id>` and `won:<id>:<move>`.
 */
import { KNOCKED_LOOSE, PICKED, type TakeRule } from "./rule";

type Shared = "enforcer" | "lockdown" | "hawk" | "wrecker";
/** The edge rusher's own. */
type Edge = "corner" | "untouchable" | "bull" | "collapse" | "unblockable" | "stuffer" | "noyards" | "neverquits" | "second" | "fresh" | "droprob" | "ninth";
/** The corner's own; the linebacker's; the safety's. (Robber, Extra Corner, Saw It Coming and Knows the Play belong to the last two.) */
type Corner = "island" | "erased" | "leap" | "bait" | "sees" | "bully" | "reroute" | "street" | "takeaway" | "pickartist";
type Backer = "downhill" | "wall" | "robber" | "shadow" | "freerunner" | "jars" | "sawit" | "greenlight" | "knows";
type Safety = "travels" | "nofly" | "everywhere" | "eighth" | "lightsout";
export type DefTake = Shared | Edge | Corner | Backer | Safety;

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
  // Cornerback.
  "hot.man": "island",
  "pure.man": "erased",
  "main.zone": "leap",
  "hot.zone": "bait",
  "pure.zone": "sees",
  "main.press": "bully",
  "hot.press": "reroute",
  "pure.press": "street",
  "hot.ball": "takeaway",
  "pure.ball": "pickartist",
  // Linebacker.
  "hot.thump": "downhill",
  "pure.thump": "wall",
  "hot.cover": "robber",
  "pure.cover": "shadow",
  "hot.blitz": "freerunner",
  "pure.blitz": "jars",
  "main.mind": "sawit",
  "pure.mind": "knows",
  // Safety.
  "hot.match": "travels",
  "hot.center": "nofly",
  "pure.center": "everywhere",
  "hot.box": "eighth",
  "pure.box": "lightsout",
  "pure.match": "shadow",
};
/** The same row name at two positions, with two different second takeovers. */
export const DEF_AT: Record<string, Record<string, DefTake>> = { LB: { "hot.mind": "greenlight" }, S: { "hot.mind": "robber" } };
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
  droprob: "Drag yourself off the line and the quarterback doesn't see you until he has thrown. He can still throw elsewhere",
  ninth: "Drag yourself off the line and your jump covers two receivers at once. Deep or outside, nobody is there",
  island: "Beaten, you close the gap while the ball is in the air. A fast early ball still beats you",
  erased: "The quarterback rarely looks at your man. Fewer balls come your way, and now and then one still does",
  leap: "Your jump on a route is longer and faster. A double move burns you all the same",
  bait: "Hang off your man and the quarterback thinks he is open. He may not bite",
  sees: "You see where the ball would come down before he throws it. He can still look at somebody else",
  bully: "Stand close at the snap and your hands stop him. Miss and he is past you",
  reroute: "Stand close and you shove him off his path. Miss and he runs it as drawn",
  street: "Your swat rips the ball out of his hands. Too early and it does nothing",
  takeaway: "Your wrap rips at the ball too. The grab can slip, and he keeps going",
  pickartist: "Pick it off and the others are slow to turn around. By the sideline there is nowhere to run",
  downhill: "You see at the snap where the run is headed. A fake shows you the wrong way",
  wall: "Stand your ground in the middle and nobody moves you. They can still run wide",
  robber: "Stand still in your zone and you break on the throw at once. Thrown elsewhere, your grass is open",
  shadow: "The man you cover is no faster than you. His cut can still beat you",
  freerunner: "The first man who tries to pick you up misses you. The second one doesn't",
  jars: "Dive into the quarterback and the ball comes out more often. Reach him as he throws and it comes out badly",
  sawit: "Before the snap an arrow shows run or pass, and which side. A fake shows you the wrong one",
  greenlight: "Your first step is already full speed. Fooled, you are far gone",
  knows: "Before the snap you see where one of them is going to run. It is one man of four or five",
  travels: "Tap a receiver before the snap and he is yours, or you take their best one. Where you stood nobody is",
  nofly: "Near a deep ball you make them hear you coming, and they drop more. By the sideline or late it does nothing",
  everywhere: "Your swat and your pick reach a lot farther. Miss and you are on the ground",
  eighth: "On a run nobody comes out to block you. On a pass it does nothing",
  lightsout: "A hit in time knocks the ball loose more often. Miss and he is gone",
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
  /** Dragged this far off the line before the snap (yards) he drops back. */
  drops: 3,
} as const;
export const BACK = {
  island: 1.1,
  erased: 0.65,
  leap: { long: 1.25, fast: 1.12 },
  /** So far off his man (yards) that he looks beaten. */
  bait: 3,
  bully: { from: 7, odds: 0.6, slow: 0.95, aside: 0, miss: 0.35 },
  reroute: { from: 7, odds: 0.55, slow: 0.4, aside: 4.5, miss: 0.15 },
  street: 0.2,
  /** Added to the odds that a wrapped man loses the ball; off the odds that the wrap holds him. */
  takeaway: { ball: 0.1, holds: 0.08 },
  convoy: 0.5,
  wall: { reach: 0.5, still: 3, near: 3.5 },
  robber: { still: 1.6, wait: 0.2 },
  jars: 0.3,
  /** Jars the Ball: this near the quarterback (yards) as he lets it go, a dive away, and the throw is off this much more (times). */
  rattles: { near: 3, off: 1.8 },
  greenlight: 1.6,
  nofly: { deep: 15, near: 3.2, odds: 0.14 },
  everywhere: { yards: 1.5, miss: 1.1 },
  lightsout: 0.2,
} as const;
const speedOf = (e: { vx: number; vy: number }) => Math.hypot(e.vx, e.vy);
/** He has beaten his blocker on this down. */
const past = (m: Record<string, number>) => (m["past"] ?? 0) > 0;
const wins = (x: { right: boolean; gain: number; wait: number }, sim: { t: number; takeMemo: Record<string, number> }) => {
  if (x.right) sim.takeMemo["past"] = sim.t;
  return x;
};
export const DEF_RULES: Record<DefTake, TakeRule> = {
  enforcer: {},
  lockdown: {},
  // (A man on the line hardly ever picks one off, 0.1 times a season: for him a ball knocked down is the moment too.)
  hawk: { moment: (r, ctx) => PICKED(r, ctx) || (ctx.me.role.startsWith("DL") && r.kind === "inc" && r.by === ctx.me.id) },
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
  droprob: { drops: EDGE.drops, unseen: ({ sim, me }) => sim.phase === "live" && me.pose !== "rush" && !me.blk },
  ninth: { drops: EDGE.drops, jumps: EDGE.ninth },
  island: { closes: BACK.island },
  erased: { hides: BACK.erased },
  leap: { leap: BACK.leap },
  bait: {
    unseen: ({ sim, me }) => {
      const m = me.man ? sim.byId.get(me.man) : undefined;
      return sim.phase === "live" && !!m && Math.hypot(m.x - me.x, m.y - me.y) > BACK.bait;
    },
  },
  sees: {},
  bully: { jam: BACK.bully },
  reroute: { jam: BACK.reroute },
  street: { rips: BACK.street },
  takeaway: {
    moment: KNOCKED_LOOSE,
    hit: (p, { sim }) => (sim["wrapT"] > 0 ? p - BACK.takeaway.holds : p),
    jars: (odds, { wrap }) => (wrap ? odds + BACK.takeaway.ball : odds),
  },
  pickartist: { moment: PICKED, convoy: BACK.convoy },
  downhill: {},
  wall: {
    // (In the middle, at the line, and he has stayed where he is.)
    reach: (c, { me }) => (Math.abs(c.y) < BACK.wall.near && speedOf(me) < BACK.wall.still ? BACK.wall.reach : 0),
    picked: (secs, { me }) => (speedOf(me) < BACK.wall.still ? secs * 0.4 : secs),
  },
  robber: { react: (secs, { me }) => (!me.man && speedOf(me) < BACK.robber.still ? secs * BACK.robber.wait : secs) },
  shadow: {
    starts: (x, { sim, me }) => {
      const m = me.man ? sim.byId.get(me.man) : undefined;
      return m ? { ...x, top: Math.max(x.top, m.top) } : x;
    },
  },
  freerunner: {
    picked: (secs, { sim }) => {
      const first = !sim.takeMemo["slipped"];
      sim.takeMemo["slipped"] = 1;
      return first ? 0 : secs;
    },
  },
  // (Too late for the sack, but he is there as the ball leaves: it comes out badly.)
  jars: { moment: (r, ctx) => KNOCKED_LOOSE(r, ctx) || !!ctx.sim.takeMemo["rattled"], jarsPasser: BACK.jars, rattles: BACK.rattles },
  sawit: {},
  greenlight: { quick: BACK.greenlight, starts: (x) => ({ ...x, accel: x.accel * BACK.greenlight }) },
  knows: {},
  travels: { travels: true },
  // (The moment is the receiver who hears him coming: that is what one sees.)
  nofly: { moment: (_, { sim }) => !!sim.takeMemo["scared"], scares: BACK.nofly },
  everywhere: { stretch: BACK.everywhere },
  eighth: { alone: true },
  // (The hit in time is the moment, whether the ball comes loose or not.)
  lightsout: {
    moment: (_, { sim }) => !!sim.takeMemo["lights"],
    jars: (odds, { hit, big }, { sim, me }) => {
      if (!hit || !big) return odds;
      sim.takeMemo["lights"] = 1;
      sim.takeSaid(`lights:${me.id}`);
      return odds + BACK.lightsout;
    },
  },
};
