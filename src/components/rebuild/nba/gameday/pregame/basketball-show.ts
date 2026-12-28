/**
 * Basketball's few seconds before the first possession (arcade look only; gameday/pregame/opening.tsx says when): the lights go
 * down and the home team's star runs through his teammates' hands, the five put their hands in and break, and the two centers
 * go up for the ball. Only numbers: where each man is, which way he faces, where the ball and the camera are. The real game is
 * never touched: the court draws a stand-in with the same ten men (court3d.ts `before`), and the game then starts as it always
 * does. The team that wins the tip is the one the game has already given the ball.
 */
import { huddleLook, lineLook, starLook, type SceneLooks } from "../scene-faces";
import type { Cue, Shot } from "@/components/rebuild/gameday/pregame/opening";
import { CT } from "@/lib/rebuild/nba/play/court";
import { HZ, type Ent, type HoopSim } from "@/lib/rebuild/nba/play/sim";

/** Seconds of each shot. Together under the six there may be at most. */
export const TIMES = { hands: 1.7, huddle: 1.35, tip: 2.9 } as const;
/** Every move it shows. Without all of them it doesn't play. */
export const MOVES = ["pg_fives", "pg_line", "pg_palm", "pg_huddle", "pg_hands", "pg_tipwait", "pg_tip", "pg_set", "pg_lean", "pg_half", "pg_hold"] as const;

/** Where the camera is and what it looks at (the building's own feet: x across, y up, z along). */
export interface ShowCam {
  at: [number, number, number];
  look: [number, number, number];
  /** How bright the men are (1 = the game's own light), and how far the building's lights are down (1 = the show before a tip). */
  men: number;
  down: number;
  /** Whether there is a ball to see. */
  ball: boolean;
}
export type HoopShot = Shot<HoopSim, ShowCam> & {
  /** Who wears what face at the moment last stepped to (arcade). */
  faces?: () => SceneLooks;
};

interface Place {
  x: number;
  z: number;
  vx?: number;
  vz?: number;
  /** Which way he faces: 0 = toward +z, a quarter turn = toward +x. */
  yaw: number;
  up?: number;
}
const MID = CT.half;
const feet = (e: Ent) => e.pl.ht / 12;
const smooth = (u: number) => {
  const k = Math.max(0, Math.min(1, u));
  return k * k * (3 - 2 * k);
};
const worth = (e: Ent) => Object.values(e.pl.a as unknown as Record<string, number>).reduce((n, v) => n + (typeof v === "number" ? v : 0), 0);

/** The game's stand-in: the same men, in places of its own, nobody doing anything of the game's. */
export function standIn(sim: HoopSim, quarter: number | undefined) {
  const ents = sim.ents.map((e) => Object.assign(Object.create(e) as Ent, { vx: 0, vy: 0, z: 0, act: "idle", shot: null, stun: 0, mv: 0, jump: 0, hands: 0, cut: 0, caught: 999, since: 999, hot: false, dash: null, lock: 0 }));
  const own = (value: unknown) => ({ value, writable: true });
  const ball = { ...sim.ball, state: "held" as HoopSim["ball"]["state"], holder: -1, to: -1, fl: null, pt: 0, pT: 0, z: 0 };
  const view = Object.create(sim) as HoopSim;
  Object.defineProperties(view, { ents: own(ents), ball: own(ball), events: own([]), phase: own("dead"), arc: own(null) });
  // (A franchise or career game is taken up part way through, but this is its tip: nothing on the boards yet.)
  if (quarter) Object.defineProperties(view, { score: own([0, 0]), q: own(1), gclock: own(quarter * HZ), clock: own(24 * HZ) });
  return { view, ents, ball };
}

/** `quarter` = how long the first one is (seconds), for a game that is only taken up later. */
export function basketballShow(sim: HoopSim, quarter?: number): HoopShot[] {
  const flip = sim.game && sim.offTeam === 1;
  /** From the building's feet to the game's, which are always seen from the attacking team. */
  const put = (e: Ent, p: Place) => {
    const s = flip ? -1 : 1;
    e.x = CT.rimX + s * p.x;
    e.y = flip ? CT.len - p.z : p.z;
    e.vx = s * (p.vx ?? 0);
    e.vy = s * (p.vz ?? 0);
    e.dir = Math.PI / 2 - p.yaw + (flip ? Math.PI : 0);
    e.z = p.up ?? 0;
  };
  const setBall = (b: HoopSim["ball"], x: number, y: number, z: number) => {
    b.x = CT.rimX + (flip ? -x : x);
    b.y = flip ? CT.len - z : z;
    b.z = y;
  };
  const home = sim.ents.filter((e) => e.team === 0).map((e) => e.i);
  const road = sim.ents.filter((e) => e.team === 1).map((e) => e.i);
  const best = (is: number[], by: (e: Ent) => number) => is.reduce((a, b) => (by(sim.ents[b]!) > by(sim.ents[a]!) ? b : a));
  const star = sim.me?.() && home.includes(sim.me()!.i) ? sim.me()!.i : best(home, worth);
  const tall = (e: Ent) => e.pl.ht * 1000 + (e.pl.wt ?? 212);
  const ring = (n: number, k: number, r: number, x: number, z: number, turn = 0): Place => {
    const a = (k / n) * Math.PI * 2 + turn;
    return { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, yaw: a + Math.PI };
  };
  const cue = (i: number, move: string, at: number, o: Partial<Cue> = {}): Cue => ({ id: String(i), move, at, flip: false, top: false, in: 0.2, ...o });

  // ── through his teammates' hands ──────────────────────────────────────────
  const line = home.filter((i) => i !== star);
  const RUN = 9.2;
  const FROM = MID - 11.4;
  /** Two on each side, the second pair four and a half feet on. */
  const spots = line.map((i, k) => ({ i, side: k % 2 ? 1 : -1, z: MID - 3 + Math.floor(k / 2) * 5.4 + (k % 2) * 0.5 }));
  const wide = feet(sim.ents[star]!) * 0.41;
  const one = standIn(sim, quarter);
  let inAt = 0;
  const hands: HoopShot = {
    faces: () => new Map([[star, { f: starLook(inAt, TIMES.hands) }], ...line.map((i, k) => [i, lineLook(k, inAt, TIMES.hands)] as const)]),
    T: TIMES.hands,
    view: one.view,
    cues: [
      cue(star, "pg_fives", 0, { top: true, in: 0.01 }),
      // (Each hand is there well before him, and slapped as he goes by: frame 24.)
      ...spots.flatMap((s) => [cue(s.i, "pg_line", 0, { flip: s.side > 0, in: 0.01 }), cue(s.i, "pg_palm", (s.z - FROM) / RUN - 0.8, { flip: s.side > 0 })]),
      ...road.map((i) => cue(i, "pg_huddle", 0, { in: 0.01 })),
    ],
    cam: (t) => ({ at: [2.6 - t * 0.7, 3.4 + t * 0.25, MID + 19 + t * 2.2], look: [0, 4.1, MID - 3 + t * 5], men: 0.95, down: 1, ball: false }),
    step(t) {
      inAt = t;
      const z = FROM + RUN * t;
      put(one.ents[star]!, { x: 0, z, vz: RUN, yaw: 0 });
      for (const s of spots) {
        // (His arm's length from the runner's hand, so tall men stand further off.)
        const e = one.ents[s.i]!;
        put(e, { x: s.side * (wide + feet(e) * 0.36), z: s.z, yaw: s.side > 0 ? -Math.PI / 2 : Math.PI / 2 });
      }
      road.forEach((i, k) => put(one.ents[i]!, ring(5, k, 3, 14, MID - 34)));
      setBall(one.ball, 0, 4, z);
    },
  };

  // ── hands in, and break ───────────────────────────────────────────────────
  const two = standIn(sim, quarter);
  let inHuddle = 0;
  const huddle: HoopShot = {
    faces: () => new Map([home, road].flatMap((men, t) => men.map((i, k) => [i, { f: huddleLook(k, t === 0, inHuddle, TIMES.huddle, i === star) }] as const))),
    T: TIMES.huddle,
    view: two.view,
    cues: [...home.map((i) => cue(i, "pg_hands", 0, { from: 12 / 61, in: 0.01 })), ...road.map((i) => cue(i, "pg_huddle", 0, { in: 0.01 }))],
    cam: (t) => {
      const a = 0.55 + t * 0.22;
      const r = 15 - t * 0.8;
      // (From above at first, so the hands are seen; down among them as they break.)
      return { at: [Math.sin(a) * r, 11.2 - t * 3.4, MID + Math.cos(a) * r], look: [0, 4.0 + t * 0.9, MID], men: 0.95, down: 1, ball: false };
    },
    step(t) {
      inHuddle = t;
      home.forEach((i, k) => put(two.ents[i]!, ring(5, k, 2.95, 0, MID)));
      road.forEach((i, k) => put(two.ents[i]!, ring(5, k, 2.95, -4, MID - 27, 0.3)));
      setBall(two.ball, 0, 3, MID);
    },
  };

  // ── the jump ball ─────────────────────────────────────────────────────────
  // Everything here is on the game's own floor, as the team that wins it sees it: across from its left, up from the basket it attacks.
  const first = sim.offTeam === 1 ? road : home;
  const other = first === home ? road : home;
  // Whoever has the ball as the game begins is the one it is tipped back to.
  const guard = first.includes(sim.ball.holder) ? sim.ball.holder : best(first, (e) => -e.pl.ht);
  const [up, down] = [best(first.filter((i) => i !== guard), tall), best(other, tall)];
  const three = standIn(sim, quarter);
  /** Highest off the floor, and the move's own start before that. His hand sweeps over the middle a moment before the top. */
  const [TOP, GO] = [0.76, 9 / 30];
  const HIT = TOP - 0.09;
  /** How long it is in the air on its way back to him. */
  const CATCH = 0.5;
  /** Up off the floor on the move's own frames 2 to 17, highest as he meets it. */
  const leap = (t: number, top: number, h: number) => {
    const u = ((t - top) * 30) / 7.5;
    return Math.abs(u) < 1 ? h * (1 - u * u) : 0;
  };
  const [CX, CY] = [CT.rimX, CT.half];
  /** Where a man lines up: round the circle (degrees, 0 = behind the man who wins it) just off the line (the badge is painted a little under nine feet out), or back toward a basket. */
  const round = (deg: number, r = 10.3) => ({ x: CX + Math.sin((deg * Math.PI) / 180) * r, y: CY + Math.cos((deg * Math.PI) / 180) * r });
  interface Spot {
    x: number;
    y: number;
    how: string;
    /** Out of the way of the others on his run (feet to one side of the straight line). */
    round?: number;
    /** Seconds after the tip before he goes. */
    late: number;
  }
  // Two and two shoulder to shoulder on either side, one of theirs behind the winner, one of his in front of the loser, and a man of each
  // back toward the basket he defends.
  const his: Spot[] = [
    { ...round(85), how: "pg_set", late: 0.1 },
    { ...round(277), how: "pg_lean", late: 0.14 },
    { ...round(192), how: "pg_half", late: 0.05 },
  ];
  const theirs: Spot[] = [
    { ...round(107), how: "pg_hold", late: 0.16 },
    { ...round(255), how: "pg_hold", late: 0.08 },
    { ...round(40), how: "pg_half", late: 0.05, round: 5 },
    { x: CX - 7, y: CY - 19.5, how: "pg_set", late: 0.12 },
  ];
  /** Each to the spot that is nearest to where the game wants him next. */
  const shareOut = (men: number[], spots: Spot[]): [number, Spot][] => {
    let [least, got]: [number, [number, Spot][]] = [1e9, []];
    const go = (k: number, left: Spot[], sum: number, so: [number, Spot][]) => {
      if (sum >= least) return;
      if (k === men.length) return void ([least, got] = [sum, so]);
      const e = sim.ents[men[k]!]!;
      left.forEach((s, n) => go(k + 1, left.filter((_, m) => m !== n), sum + (e.x - s.x) ** 2 + (e.y - s.y) ** 2, [...so, [men[k]!, s]]));
    };
    go(0, spots, 0, []);
    return got;
  };
  const line2 = [...shareOut(first.filter((i) => i !== up && i !== guard), his), ...shareOut(other.filter((i) => i !== down), theirs)];
  const safe: Spot = { x: CX + 0.5, y: CY + 17, how: "pg_set", late: 0 };
  const placed = [...line2, [guard, safe] as [number, Spot]];
  /** `k` of the way there after `t` of `T` seconds: up to speed, along, and down again. */
  const along = (t: number, T: number) => {
    const R = Math.min(0.35, T / 2);
    if (t <= 0) return 0;
    if (t >= T) return 1;
    const v = 1 / (T - R);
    return t < R ? (v * t * t) / (2 * R) : t > T - R ? 1 - (v * (T - t) ** 2) / (2 * R) : v * (t - R / 2);
  };
  const T3 = TIMES.tip;
  /** On his run from there to where the game begins, looking where he goes and, as he gets there, the way it has him. */
  const run = (i: number, from: { x: number; y: number }, start: number, t: number, still: number, bend = 0, lift = 0) => {
    const real = sim.ents[i]!;
    const T = T3 - 0.05 - start;
    const [dx, dy] = [real.x - from.x, real.y - from.y];
    const D = Math.hypot(dx, dy) || 1;
    const at = (s: number) => {
      const k = along(s - start, T);
      const b = 4 * k * (1 - k) * bend;
      return [from.x + dx * k - (dy / D) * b, from.y + dy * k + (dx / D) * b] as const;
    };
    const [x, y] = at(t);
    const [x2, y2] = at(t + 0.02);
    const e = three.ents[i]!;
    const [vx, vy] = [(x2 - x) / 0.02, (y2 - y) / 0.02];
    Object.assign(e, { x, y, vx, vy, z: lift, dir: t < start || Math.hypot(vx, vy) < 1.5 ? (t > start + T / 2 ? real.dir : still) : t > T3 - 0.42 ? real.dir : Math.atan2(vy, vx) });
  };
  const inward = (s: { x: number; y: number }) => Math.atan2(CY - s.y, CX - s.x);
  /** Whether the man he has his arm out to is on his left. */
  const onLeft = (i: number, s: Spot) => {
    const by = placed.filter(([j]) => j !== i).map(([, o]) => o).sort((p, q) => Math.hypot(p.x - s.x, p.y - s.y) - Math.hypot(q.x - s.x, q.y - s.y))[0]!;
    const d = inward(s);
    return (by.x - s.x) * Math.sin(d) - (by.y - s.y) * Math.cos(d) > 0;
  };
  // (Its own feet from here for the building: the camera's.)
  const world = (x: number, y: number, up_: number): [number, number, number] => (flip ? [CX - x, up_, CT.len - y] : [x - CX, up_, y]);
  // From high over the winner's shoulder, where the circle is a circle; and up into the rafters, to the very place the game's own
  // opening comes down from, by when everybody is where it finds him.
  const eye = { from: [CX - 22, 26, CY + 34] as const, to: [CX - 44, 38, CY + 52] as const };
  const touch = { x: CX - 0.35, y: CY, z: feet(sim.ents[up]!) * 1.19 + 2.43 };
  const jump: HoopShot = {
    T: T3,
    view: three.view,
    cues: [
      ...[up, down].map((i) => cue(i, "pg_tipwait", 0, { in: 0.01 })),
      cue(up, "pg_tip", TOP - GO, { in: 0.1 }),
      cue(down, "pg_tip", TOP - GO + 0.07, { in: 0.1 }),
      cue(guard, "catch", HIT + CATCH * 0.32, { top: true, in: 0.16 }),
      ...placed.map(([i, s], k) => cue(i, s.how, 0, { in: 0.01, from: ((k * 3) % 7) / 7, flip: s.how === "pg_hold" ? onLeft(i, s) : k % 2 === 0 })),
    ],
    cam: (t) => {
      const k = smooth((t - 1.05) / (T3 - 1.07));
      const at = eye.from.map((a, n) => a + (eye.to[n]! - a) * k) as [number, number, number];
      return { at: world(at[0], at[2], at[1]), look: world(CX, CY + 3.4 * (1 - k), 2.2 + smooth(t / 0.4) * 0.9 + 2.5 * k), men: 0.85 - 0.59 * smooth((t - 1.6) / 1.1), down: sim.opts.start ? 1 - smooth((t - 1.2) / 1.4) : 1, ball: true };
    },
    step(t) {
      const near = smooth((t - TOP + 0.36) / 0.36);
      const [a, z] = [{ x: CX - 0.1, y: CY + 2.35 - near * 1.2 }, { x: CX + 0.1, y: CY - 2.35 + smooth((t - TOP + 0.3) / 0.36) * 0.4 }];
      run(up, a, TOP + 0.2, t, -Math.PI / 2, 0, leap(t, TOP, 2.5));
      run(down, z, TOP + 0.24, t, Math.PI / 2, 0, leap(t, TOP + 0.07, 2.1));
      for (const [i, s] of line2) run(i, s, HIT + s.late, t, inward(s), s.round ?? 0);
      run(guard, safe, HIT + CATCH + 0.12, t, inward(safe));
      const b = three.ball;
      const s = t - HIT;
      if (s < 0) {
        // Tossed straight up between them, just past the top as he gets there.
        const top = touch.z + 16 * 0.14 ** 2;
        b.state = "loose";
        Object.assign(b, { x: touch.x, y: touch.y, z: top - 16 * (t - HIT + 0.14) ** 2 });
      } else if (s < CATCH) {
        const k = s / CATCH;
        b.state = "pass";
        b.to = guard;
        [b.pt, b.pT] = [k * 30, 30];
        Object.assign(b, { x: touch.x + (safe.x - touch.x) * k, y: touch.y + (safe.y - 1.3 - touch.y) * k, z: touch.z + (4.6 - touch.z) * k + 4 * 1.3 * k * (1 - k) });
      } else {
        b.state = "held";
        b.holder = guard;
        three.ents[guard]!.caught = Math.round((s - CATCH) * 60);
      }
    },
  };
  return [hands, huddle, jump];
}
