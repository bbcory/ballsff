/** The quarterback's takeovers with a rule of their own: each changes one thing, and has its own way to go wrong. */
import type { TakeRule } from "./rule";

export type QbTake =
  | "rocket"
  | "moon"
  | "xray"
  | "calm"
  | "pocket"
  | "slip"
  | "keep"
  | "laser"
  | "quick"
  | "place"
  | "audible"
  | "script";
export const QB_IDS: Record<string, QbTake> = {
  "main.arm": "rocket",
  "pure.arm": "moon",
  "hot.arm": "xray",
  "main.mind": "calm",
  "hot.mind": "pocket",
  "main.run": "slip",
  "hot.run": "keep",
  "main.acc": "laser",
  "hot.acc": "quick",
  "pure.acc": "place",
  "pure.mind": "audible",
  "pure.run": "script",
};

/** The line under its name. */
export const QB_LINES: Record<QbTake, string> = {
  rocket: "Every throw is a flat rocket. Short ones are hard to hold",
  moon: "Every throw goes sky high. Two men under it is trouble",
  xray: "At the snap you see where your deep men are headed",
  calm: "Throw with a rusher on you: it flies true and is caught more often",
  pocket: "Your blockers hold a second longer. A free rusher still comes",
  slip: "The first rusher to reach you usually misses. Only the first",
  keep: "The first hit rarely brings you down when you run. A big hitter still can",
  laser: "A ball you drag to your man lands right where you aim it. Tapped throws don't",
  quick: "Short throws leave at once, and they break on them late. Nothing past 15 yards",
  place: "Drag off your man to put it to that side of him. The wrong side is theirs",
  audible: "Before the snap, tap a man: go deep, cut in, or back as drawn",
  script: "Roll out of the pocket and your men break for open grass",
};

export const TAKE = {
  /** Faster and farther, and nearly flat: a man in the lane gets a hand on it, and a short one comes in too hot. */
  rocket: {
    speed: 1.18,
    range: 4,
    arc: 0.015,
    hot: 0.16,
    under: 10,
    far: 0.2,
    reel: 0.6,
    stride: 0.35,
  },
  /** Hangs: he goes up for it, over one man. A second one under it costs far more, and the hang gives them time to get there. */
  moon: { speed: 0.85, range: 8, hang: 1.4, base: 3, arc: 0.25, up: 0.14, crowd: 0.14, trust: 0.7 },
  /** Seconds after the snap the ghosts are up, and how far downfield a man has to be headed to have one. */
  xray: { secs: 1.1, deep: 18, room: 3, rush: 0.4 },
  /** What a throw made with a rusher on him gains at the catch. */
  calm: { up: 0.12 },
  /** Seconds more the rush is held. */
  pocket: { hold: 1 },
  /** How often the first one there misses. */
  slip: { odds: 0.85 },
  laser: { aimed: 0.15 },
  quick: { deep: 15, speed: 1.3, late: 1.35 },
  place: { yards: 1.5 },
  script: { out: 4 },
  /** What is left of the first tackler's chance, unless he is a big hitter. */
  keep: { left: 0.25 },
} as const;

const { rocket, moon, xray } = TAKE;

export const QB_RULES: Record<QbTake, TakeRule> = {
  rocket: {
    range: rocket.range,
    speed: rocket.speed,
    kind: "bullet",
    peak: (d) => 0.9 + d * rocket.arc,
    // (A short one comes in too hot to hold, and a deep one is past him before he can settle under it.)
    throwOdds: ({ depth, deep }) => -(depth < rocket.under ? rocket.hot : deep ? rocket.far : 0),
    // (It takes him off his stride to hang on to it.)
    stride: (runT) => (runT < rocket.reel ? rocket.stride : 1),
  },
  moon: {
    range: moon.range,
    speed: moon.speed,
    kind: "lob",
    peak: (d) => moon.base + d * moon.arc,
    hang: moon.hang,
    jump: moon.up,
    crowd: moon.crowd,
    trust: moon.trust,
  },
  xray: {
    ghosts: { secs: xray.secs, deep: xray.deep, room: xray.room },
    // (A deep one let go while the ghosts are still up is off his back foot.)
    throwOdds: ({ deep, at }) => (deep && at <= xray.secs ? -xray.rush : 0),
  },
  laser: { aimed: TAKE.laser.aimed },
  quick: { short: TAKE.quick },
  place: { place: TAKE.place.yards },
  audible: { reroute: true },
  script: { script: TAKE.script.out },
  calm: { calm: true, throwOdds: (_, { sim }) => (sim.takeMemo["hotThrow"] ? TAKE.calm.up : 0) },
  pocket: { hold: TAKE.pocket.hold },
  slip: { slip: TAKE.slip.odds },
  keep: {
    // (Asked of the man with the ball, so it is his own runs alone. The first man to get there, and him only.)
    tackle: (p, { how }, { sim, me }) => {
      if (me !== sim.qb || sim.takeMemo["met"]) return p;
      sim.takeMemo["met"] = 1;
      sim.takeMemo["shrugAt"] = sim.t;
      sim.takeSaid("take:shrug");
      return how === "low" ? p : p * TAKE.keep.left;
    },
  },
};
