/**
 * The runner's takeovers (running back). Each does one thing one can see: a man falls, a man goes over, he jumps over somebody standing, the lane lights up, he turns on a dime. None of
 * them is made to gain more yards: what it gives in one place it takes back in another (measured over seasons, scripts/gameday/takeover-runs.ts).
 */
import type { TakeRule } from "./rule";

export type RbTake = "ankles" | "dozer" | "reel" | "daylight" | "cutback" | "frenzy" | "wreck" | "armor" | "slot" | "seer" | "caller" | "angry" | "extra" | "freight" | "screen";

export const RB_IDS: Record<string, RbTake> = {
  "main.shift": "ankles",
  "pure.shift": "reel",
  "hot.shift": "frenzy",
  "main.power": "dozer",
  "hot.power": "freight",
  "pure.power": "wreck",
  "main.eyes": "daylight",
  "hot.eyes": "cutback",
  "pure.eyes": "seer",
  "main.catch": "caller",
  "hot.catch": "screen",
  "main.block": "armor",
  "hot.block": "angry",
  "pure.block": "extra",
  "pure.catch": "slot",
};

/** The line under its name. */
export const RB_LINES: Record<RbTake, string> = {
  ankles: "Fool a man with a juke and he goes down. The same juke twice fools nobody",
  reel: "Hurdle a man who is standing up, if you time it. Miss it and you get flipped",
  dozer: "Run through a man and keep going. A second one right behind him is trouble",
  daylight: "The hole lights up before you have the ball, and past the line too. It can still close",
  cutback: "Hit the brakes, then go the other way at full speed. Not without the brakes",
  frenzy: "Your second juke in a row is as good as the first. The third one is tired",
  freight: "When one man has you, keep going forward and you drag him with you. A second man ends it",
  wreck: "Lower your shoulder in a crowd and you come out the other side, ball in your arms. It costs you speed",
  armor: "Break a tackle and you hardly slow down. You still have to break it",
  seer: "Ghosts show you where the two nearest tacklers are headed, nothing more. It is a guess, they can still turn",
  screen: "Catch it short and two of your linemen are already out in front. They can still miss their man",
  caller: "Call and the quarterback throws it to you. Call with a man on you and it can be picked off",
  angry: "Get a clean block and your man goes on his back, and you can take the next one. Miss and you miss both",
  extra: "One block holds up two men side by side. Too far apart and it is only one",
  slot: "Cut short and the man on you turns the wrong way. Deep down the field it does nothing",
};

export const RB = {
  /** The hole stays lit so far past the line (yards), and so long into the run (seconds): it only shows him the way, his blocks hold no longer. */
  daylight: [15, 4],
  /** Seconds a man fooled by a juke is out of it: he goes to the ground, clean or only just. */
  ankles: { clean: 1.7, just: 1.35 },
  /** What he keeps of his speed when he has run through a man, how long he staggers, and the odds the next man gets back, so long after. */
  dozer: { keep: 0.96, stagger: 0.03, next: 0.09, soon: 1 },
  /** After the brakes (swipe down): so long he may turn, for so long it pushes him, how hard he cuts, and how much of a turn it takes (0 to 1, sideways). */
  cutback: { turn: 0.6, push: 0.45, accel: 75, side: 0.45 },
  /** The second juke, so long after the first: how much sooner it can come. */
  frenzy: { soon: 1.5, wait: 0.6 },
  /** Dragging one man along: yards a second, seconds if he doesn't push forward, seconds if he does, what a tap or swipe adds, seconds in all, and how near a second man ends it. */
  freight: { speed: 2.4, grace: 0.22, push: 0.6, tap: 0.2, most: 1, second: 1.3 },
  /** Times the odds that the ball comes out while he powers through. */
  wreck: 0.2,
  /** In traffic (so many men within so many yards) his shoulder costs a tackler this much of his odds, and he comes out of it no faster than this. One man alone: nothing. */
  pile: { men: 2, yards: 2.4, odds: 0.12, keep: 0.6 },
  /** What he keeps of his speed out of a broken tackle, and of the stagger. */
  armor: { keep: 0.85, stagger: 0.25 },
  /** Added to what a cut is worth against the man on him, no deeper than this (yards). A back loses these breaks by so much that less than this is never seen; he catches no more for it. */
  slot: { worth: 3, deep: 8 },
  /** Where they will be in so long (seconds), the ones this near (yards), so many of them. */
  seer: { secs: 0.5, far: 11, men: 2 },
  /** Linemen who leave with a short throw to him: no deeper than this (yards), so many, so far ahead of him, how much faster than they run, for so long (seconds). */
  screen: { deep: 5, men: 2, ahead: 3, speed: 1.3, secs: 3.5 },
  /** The odds a man he fitted cleanly goes on his back. */
  angry: 0.75,
  /** The second man: this near the first (yards), held up so long (seconds). */
  extra: { yards: 2.4, secs: 1.1 },
} as const;

export const RB_RULES: Record<RbTake, TakeRule> = {
  ankles: {
    beaten: (x) => (x.move === "juke" ? { ...x, stun: x.clean ? RB.ankles.clean : RB.ankles.just } : x),
  },
  dozer: {
    // (The next man, right behind the one he has gone through, meets a man who is not set.)
    tackle: (p, _x, { sim }) => (sim.t - (sim.takeMemo["through"] ?? -9) < RB.dozer.soon ? p + RB.dozer.next : p),
    beaten: (x, { sim }) => {
      if (x.move !== "power") return x;
      sim.takeMemo["through"] = sim.t;
      return { ...x, keep: Math.max(x.keep, RB.dozer.keep), stumble: x.clean ? 0 : RB.dozer.stagger };
    },
  },
  reel: {
    // (Only in time. Too early or too late it is what it always was: he runs into him, and is turned over.)
    fits: (fits, { move, how, timed }) => (move === "hurdle" && how === "square" && timed ? 2 : fits),
  },
  daylight: { lane: { after: () => 0, early: true, far: RB.daylight } },
  cutback: {
    run: ({ sp, accel }, { sim, me }) => {
      const m = sim.takeMemo, braking = sim["jukeT"] > 0 && sim["jukeDir"] === 0;
      // (Which way he was going as he hit them.)
      if (braking && !m["braking"]) [m["at"], m["way"]] = [sim.t, Math.abs(me.vx) > 0.6 ? Math.sign(me.vx) : 0];
      m["braking"] = braking ? 1 : 0;
      const want = sim["dirVec"]?.[0] ?? 0, turned = m["way"] ? Math.sign(want) === -m["way"]! : true;
      if (sim.t - (m["at"] ?? -9) < RB.cutback.turn && Math.abs(want) > RB.cutback.side && turned) {
        m["at"] = -9;
        m["push"] = sim.t + RB.cutback.push;
        sim.takeSaid(`cutback:${me.id}:${want > 0 ? 1 : -1}`);
      }
      return sim.t < (m["push"] ?? -9) ? { sp: Math.max(sp, me.top * 0.97), accel: Math.max(accel, RB.cutback.accel) } : { sp, accel };
    },
  },
  frenzy: {
    move: (x, { sim }) => {
      const m = sim.takeMemo;
      if (x.kind !== "juke") return x;
      const row = sim.t - (m["juke"] ?? -9) < RB.frenzy.soon ? (m["row"] ?? 0) + 1 : 1;
      [m["juke"], m["row"]] = [sim.t, row];
      if (row !== 2) return x;
      sim.takeSaid("frenzy");
      return { wait: x.wait * RB.frenzy.wait, worth: 1 };
    },
  },
  // (`instead`: with the old badges on top these two were the only ones over the yards record, best 2,290 and 2,337.)
  freight: { instead: true, drags: RB.freight },
  wreck: {
    instead: true,
    tackle: (p, { move }, { sim, me }) => {
      const m = sim.takeMemo;
      m["power"] = move === "power" ? 1 : 0;
      m["pile"] = m["power"] && sim.ents.filter((e) => e.side === "d" && e.stun <= 0 && Math.hypot(e.x - me.x, e.y - me.y) < RB.pile.yards).length >= RB.pile.men ? 1 : 0;
      return m["pile"] ? p - RB.pile.odds : p;
    },
    beaten: (x, { sim, me }) => {
      if (!sim.takeMemo["pile"] || x.move !== "power") return x;
      sim.takeSaid(`pile:${me.id}`);
      return { ...x, keep: Math.min(x.keep, RB.pile.keep), stumble: 0 };
    },
    fumble: (chance, { sim }) => (sim.takeMemo["power"] ? chance * RB.wreck : chance),
  },
  armor: {
    // (Past a move in time he keeps it all as it is: this is for the arm that was on him.)
    beaten: (x) => ({ ...x, keep: Math.max(x.keep, RB.armor.keep), stumble: x.stumble * RB.armor.stagger }),
  },
  seer: { hunters: RB.seer },
  caller: { answers: true },
  screen: { escort: RB.screen },
  angry: { flat: (odds, { fit }) => (fit === 2 ? Math.max(odds, RB.angry) : odds) },
  extra: { wide: RB.extra },
  slot: { cut: (worth, { me }) => (me.y <= RB.slot.deep ? worth + RB.slot.worth : worth), breaks: (worth, { me }) => (me.y <= RB.slot.deep ? worth + RB.slot.worth : worth) },
};
