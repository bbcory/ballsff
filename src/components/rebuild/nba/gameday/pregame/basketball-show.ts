/**
 * Basketball's few seconds before the first possession (arcade look only; gameday/pregame/opening.tsx says when): the lights go
 * down and the home team's star runs through his teammates' hands, the five put their hands in and break, and the two centers
 * go up for the ball. Only numbers: where each man is, which way he faces, where the ball and the camera are. The real game is
 * never touched: the court draws a stand-in with the same ten men (court3d.ts `before`), and the game then starts as it always
 * does. The team that wins the tip is the one the game has already given the ball.
 */
import type { Cue, Shot } from "@/components/rebuild/gameday/pregame/opening";
import { CT } from "@/lib/rebuild/nba/play/court";
import { HZ, type Ent, type HoopSim } from "@/lib/rebuild/nba/play/sim";

/** Seconds of each shot. Together under the six there may be at most. */
export const TIMES = { hands: 2.1, huddle: 1.55, tip: 2.15 } as const;
/** Every move it shows. Without all of them it doesn't play. */
export const MOVES = ["pg_fives", "pg_line", "pg_palm", "pg_huddle", "pg_hands", "pg_tipwait", "pg_tip"] as const;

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
export type HoopShot = Shot<HoopSim, ShowCam>;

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
function standIn(sim: HoopSim, quarter: number | undefined) {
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
  const FROM = MID - 13;
  /** Two on each side, the second pair four and a half feet on. */
  const spots = line.map((i, k) => ({ i, side: k % 2 ? 1 : -1, z: MID - 3 + Math.floor(k / 2) * 5.4 + (k % 2) * 0.5 }));
  const wide = feet(sim.ents[star]!) * 0.41;
  const one = standIn(sim, quarter);
  const hands: HoopShot = {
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
  const huddle: HoopShot = {
    T: TIMES.huddle,
    view: two.view,
    cues: [...home.map((i) => cue(i, "pg_hands", 0, { from: 12 / 61, in: 0.01 })), ...road.map((i) => cue(i, "pg_huddle", 0, { in: 0.01 }))],
    cam: (t) => {
      const a = 0.55 + t * 0.22;
      const r = 15 - t * 0.8;
      // (From above at first, so the hands are seen; down among them as they break.)
      return { at: [Math.sin(a) * r, 11.2 - t * 3.4, MID + Math.cos(a) * r], look: [0, 4.0 + t * 0.9, MID], men: 0.95, down: 1, ball: false };
    },
    step() {
      home.forEach((i, k) => put(two.ents[i]!, ring(5, k, 2.95, 0, MID)));
      road.forEach((i, k) => put(two.ents[i]!, ring(5, k, 2.95, -4, MID - 27, 0.3)));
      setBall(two.ball, 0, 3, MID);
    },
  };

  // ── the jump ball ─────────────────────────────────────────────────────────
  const first = sim.offTeam === 1 ? road : home;
  const other = first === home ? road : home;
  const [up, down] = [best(first, tall), best(other, tall)];
  /** He faces the basket he attacks: toward z 0, or the far one. */
  const to = flip ? 1 : -1;
  /** Highest off the floor, and the move's own start before that. His hand sweeps over the middle a moment before the top. */
  const [TOP, GO] = [0.86, 9 / 30];
  const HIT = TOP - 0.09;
  const guard = best(first.filter((i) => i !== up), (e) => -e.pl.ht);
  const mates = first.filter((i) => i !== up && i !== guard);
  const three = standIn(sim, quarter);
  /** Up off the floor on the move's own frames 2 to 17, highest as he meets it. */
  const leap = (t: number, hit: number, h: number) => {
    const u = ((t - hit) * 30) / 7.5;
    return Math.abs(u) < 1 ? h * (1 - u * u) : 0;
  };
  const touch = { x: 0.35 * to, y: feet(sim.ents[up]!) * 1.19 + 2.43, z: MID };
  const CATCH = 0.56;
  const stand = (a: number): Place => ({ x: Math.sin(a) * 8.6, z: MID + Math.cos(a) * 8.6, yaw: a + Math.PI });
  // The camera is out at +x: everybody else stands round the far side of the circle and at its two ends.
  const seat = (at: number, side: number) => stand(-Math.PI / 2 + side * at);
  // (Behind the man who wins it, where his hand sends it, with nobody in front of him.)
  const back = seat(1.5, -to);
  const jump: HoopShot = {
    T: TIMES.tip,
    view: three.view,
    cues: [...[up, down].map((i) => cue(i, "pg_tipwait", 0, { in: 0.01 })), cue(up, "pg_tip", TOP - GO, { in: 0.1 }), cue(down, "pg_tip", TOP - GO + 0.07, { in: 0.1 }), cue(guard, "catch", HIT + CATCH * 0.32, { top: true, in: 0.16 }), ...sim.ents.map((e) => e.i).filter((i) => i !== up && i !== down).map((i) => cue(i, "i_ready", 0, { in: 0.01, from: ((i * 3) % 7) / 7 }))],
    cam: (t) => ({ at: [25.5 - t * 1.6, 4.4, MID - to * (3.5 - t * 0.8)], look: [0, 5.4 + smooth((t - 0.05) / 0.45) * 1.7 - smooth((t - 0.95) / 0.5) * 2.6, MID - to * smooth((t - 0.9) / 0.55) * 5.6], men: 0.8, down: sim.opts.start ? 1 - smooth((t - 0.95) / 0.9) : 1, ball: true }),
    step(t) {
      const near = smooth((t - TOP + 0.36) / 0.36);
      // (He attacks toward `to`, so he stands on the other side of the ball.)
      const his = 2.35 - near * 1.2;
      const theirs = 2.35 - smooth((t - TOP + 0.3) / 0.36) * 0.4;
      put(three.ents[up]!, { x: 0.1, z: MID - to * his, yaw: to > 0 ? 0 : Math.PI, up: leap(t, TOP, 2.5) });
      put(three.ents[down]!, { x: -0.1, z: MID + to * theirs, yaw: to > 0 ? Math.PI : 0, up: leap(t, TOP + 0.07, 2.1) });
      mates.forEach((i, k) => put(three.ents[i]!, seat(0.2 + k * 0.35, -to)));
      other.filter((i) => i !== down).forEach((i, k) => put(three.ents[i]!, seat(0.2 + k * 0.42, to)));
      const g = three.ents[guard]!;
      put(g, back);
      const b = three.ball;
      const s = t - HIT;
      if (s < 0) {
        // Tossed straight up between them, just past the top as he gets there.
        const top = touch.y + 16 * 0.14 ** 2;
        b.state = "loose";
        setBall(b, touch.x, top - 16 * (t - HIT + 0.14) ** 2, touch.z);
      } else if (s < CATCH) {
        const k = s / CATCH;
        b.state = "pass";
        b.to = guard;
        [b.pt, b.pT] = [k * 30, 30];
        setBall(b, touch.x + (back.x - touch.x) * k, touch.y + (4.6 - touch.y) * k + 4 * 1.3 * k * (1 - k), touch.z + (back.z + to * 1.3 - touch.z) * k);
      } else {
        b.state = "held";
        b.holder = guard;
        g.caught = Math.round((s - CATCH) * 60);
      }
    },
  };
  return [hands, huddle, jump];
}
