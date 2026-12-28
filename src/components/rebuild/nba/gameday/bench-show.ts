/**
 * Career basketball while he sits (arcade look): his seat at the end of the bench by the scorer's table, the game going on at the
 * basket behind him, and then up, along to the table and ready to go in. The court draws it on the same stage as the scene
 * before a tip (court3d.ts `before`): only numbers here, the real game is never touched.
 *
 * What goes on behind him is the engine's own game: `plays` are baskets it really scored while he sat, each at the end that team
 * attacks, falling as the clock over it gets there. There are only a few seconds, so only a few of them are shown; the words
 * beside it have the rest.
 */
import type { Cue } from "@/components/rebuild/gameday/pregame/opening";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";
import { has, want } from "../../athlete/packs";
import type { Guest } from "./court3d";
import { standIn, type HoopShot } from "./pregame/basketball-show";
import { awayAt, benchLook, type SceneLooks } from "./scene-faces";

/** A basket that went in while he sat: which team, how many points, and when in the scene (0…1). */
export interface AsidePlay {
  team: 0 | 1;
  pts: number;
  u: number;
}
export interface Aside {
  /** New for every time he sits. */
  key: string;
  /** His team and his id. */
  team: 0 | 1;
  id: string;
  /** Seconds it takes, how far along it is now (0…1), and whether he goes back in at the end. */
  T: number;
  u: () => number;
  back: boolean;
  plays: AsidePlay[];
  /** Moments on the bench worth a reaction (0…1), good ones. */
  cheers: number[];
}

/** His moves, best first. Whatever has not come yet is stood in for by one that has. */
const pick = (...ids: string[]) => ids.find((m) => has(m, "nba")) ?? null;
/** The end of the bench by the table, home and away, and where he checks in (the building's feet). */
/** (`x` is the middle of the seat. His feet are 0.23 of his height in front of it: how the sitting moves are made.) */
const SEAT = { x: 32.4, home: 63.6, away: 30.4 } as const;
const TABLE = { x: 27, home: 55.4, away: 38.6 } as const;
/** The last of it: up off the bench and over to the table. */
const RISE = 1.6;
const WALK = 1.6;
/** The moves of the bench, the table, the slap of hands and the huddle: asked for as the game opens, and whether he can sit yet. */
export const askForBench = () => (["nba-offball", "nba-cheer", "nba-pregame"] as const).forEach((p) => void Promise.resolve(want(p)).catch(() => undefined));
export const canSit = () => has("b_sit", "nba");
/**
 * Where the man checking in waits while play goes on: at the sideline on the table's side, level with the end being played (`high` = the
 * far one). Right at the table he was out of the picture six times in seven: the camera is on the play.
 */
export function atTable(team: 0 | 1, pl: Ent["pl"], high: boolean): Guest {
  return { pl, team, x: 27.2, z: high ? CT.len - 18 : 18, vx: 0, vz: 0, yaw: -Math.PI / 2, move: pick("w_in", "i_hips") ?? "" };
}
/** Seconds between two baskets behind him: as long as men need to get to the other end. */
const GAP = 2.3;

const smooth = (u: number) => {
  const k = Math.max(0, Math.min(1, u));
  return k * k * (3 - 2 * k);
};

/** Which of the baskets there is time to show. */
export function shownPlays(plays: AsidePlay[], T: number, until = T - RISE - WALK): AsidePlay[] {
  const out: AsidePlay[] = [];
  let last = -0.6;
  for (const p of plays) {
    const t = p.u * T;
    if (t < 1.1 || t > until || t - last < GAP) continue;
    out.push(p);
    last = t;
  }
  return out;
}

/** `null` when he can't be shown (he isn't one of the ten, or there is no move to sit him down with). */
export function benchShow(sim: HoopSim, a: Aside): (HoopShot & { faces?: () => SceneLooks }) | null {
  // (His night is over: he isn't one of the ten any more, so he is shown in place of one of his own.)
  const me = sim.ents.find((e) => e.pl.id === a.id) ?? sim.ents.find((e) => e.team === a.team) ?? null;
  const his = sim.rosters[a.team].find((p) => p.id === a.id);
  const sit = pick("b_sit", "w_knees", "pg_lean");
  if (!me || !his || !sit) return null;
  const flip = sim.game && sim.offTeam === 1;
  const s = flip ? -1 : 1;
  const { view, ents, ball } = standIn(sim, undefined);
  ents[me.i]!.pl = his;
  const put = (e: Ent, x: number, z: number, vx: number, vz: number, yaw: number) => {
    e.x = CT.rimX + s * x;
    e.y = flip ? CT.len - z : z;
    e.vx = s * vx;
    e.vy = s * vz;
    e.dir = Math.PI / 2 - yaw + (flip ? Math.PI : 0);
  };
  const setBall = (x: number, y: number, z: number) => {
    ball.x = CT.rimX + s * x;
    ball.y = flip ? CT.len - z : z;
    ball.z = y;
  };
  const home = a.team === 0;
  // His bench is on this side of the floor; the camera looks down it from the table, away from the middle.
  const way = home ? 1 : -1;
  const [seatZ, tableZ] = home ? [SEAT.home, TABLE.home] : [SEAT.away, TABLE.away];
  const seated = has("b_sit", "nba");
  const seatX = SEAT.x - (seated ? 0.23 * (his.ht / 12) : 2.5);

  // ── the four and four behind him ─────────────────────────────────────────
  const men = ([0, 1] as const).map((t) => ents.filter((e) => e.team === t && e.i !== me.i).slice(0, 4));
  const spare = ents.filter((e) => e.i !== me.i && !men[0]!.includes(e) && !men[1]!.includes(e));
  const T = a.T;
  const up = T - RISE - WALK;
  const plays = shownPlays(a.plays, T, a.back ? up : T - 0.8);
  /** The basket each team attacks: the home team's is at the low end. */
  const hoop = (t: 0 | 1) => (t === 0 ? CT.rimY : CT.len - CT.rimY);
  // Across from the middle and out from the basket: a wing, a corner, the other wing, and whoever takes it.
  const SPOTS: [number, number][] = [[-19, 17], [20, 9], [9, 24], [-3, 21]];
  /** Where man `k` of a team stands as play `n` falls (attacking or guarding). */
  const spot = (n: number, t: 0 | 1, k: number): { x: number; z: number } => {
    const p = plays[Math.min(n, plays.length - 1)];
    const off = p?.team ?? (home ? 1 : 0);
    const turn = ((n * 7 + 3) % 4) + k;
    const [sx, sd] = SPOTS[turn % 4]!;
    const mirror = n % 2 ? -1 : 1;
    // The man who scores: at the rim for two, out past the line for three.
    const shooter = turn % 4 === 3 && !!p;
    const [x, d] = shooter ? (p!.pts >= 3 ? [mirror * 12, 21] : [mirror * 2.2, 3.4]) : [mirror * sx, sd];
    const z = hoop(off);
    const dir = z < CT.half ? 1 : -1;
    // A defender is between his man and the basket.
    const [gx, gd] = t === off ? [x, d] : [x * 0.76, Math.max(2.4, d * 0.72)];
    return { x: gx, z: z + dir * gd };
  };
  const shooterOf = (n: number) => {
    const p = plays[n]!;
    return men[p.team]![(3 - ((n * 7 + 3) % 4) + 4) % 4]!;
  };
  const times = plays.map((p) => p.u * T);
  /** A man's place at any moment: from where the last basket left him to where the next one wants him. */
  const place = (t: number, team: 0 | 1, k: number) => {
    let n = 0;
    while (n < times.length && t > times[n]! + 0.25) n++;
    const lag = ((k * 5 + team * 3) % 7) * 0.05;
    if (n >= times.length) {
      const q = Math.max(0, times.length - 1);
      return spot(q, team, k);
    }
    const from = n === 0 ? spot(n, team, (k + 1) % 4) : spot(n - 1, team, k);
    const to = spot(n, team, k);
    const [t0, t1] = [n === 0 ? 0 : times[n - 1]! + 0.25 + lag, times[n]! - 0.4];
    const u = smooth((t - t0) / Math.max(0.4, t1 - t0));
    return { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u };
  };

  const stand = pick("b_up");
  const wait = pick("w_in", "i_hips", "pg_hold");
  const clap = pick("b_react");
  const cue = (i: number, move: string, at: number, o: Partial<Cue> = {}): Cue => ({ id: String(i), move, at, flip: false, top: false, in: 0.25, ...o });
  const cues: Cue[] = [cue(me.i, sit, 0, { in: 0.01 })];
  if (clap) for (const c of a.cheers) if (c * T > 1 && c * T < up - 1.8) {
    // (Back to sitting before the clap has run out: a picture too late and he would be standing in between.)
    cues.push(cue(me.i, clap, c * T), cue(me.i, sit, c * T + 1.3, { in: 0.3 }));
  }
  if (a.back) {
    if (stand) cues.push(cue(me.i, stand, up, { in: 0.12 }));
    if (wait) cues.push(cue(me.i, wait, T - 0.1, { in: 0.3 }));
  }
  cues.sort((x, y) => x.at - y.at);

  const cam = (t: number) => {
    // Up the bench from beside the table: him from the side, watching, and the basket at that end with the game going on at it. A slow
    // push in; and as he gets up it backs out onto the floor, so he comes to the table facing it (on the left: the words are right).
    const k = smooth(t / Math.max(1, up));
    const b = a.back ? smooth((t - up) / (RISE + WALK * 0.8)) : 0;
    const mix = (p: number, q: number) => p + (q - p) * b;
    const at: [number, number, number] = [mix(29.6, 11), mix(4.9 - k * 0.3, 4.8), mix(seatZ - way * (11.6 - k * 1.2), tableZ - way * 3)];
    const look: [number, number, number] = [mix(28.9, 27), mix(3.7, 5.2), mix(seatZ, tableZ + 1.8)];
    return { at, look, men: 0.78, down: 0, ball: true };
  };

  let now = 0;
  const onFace = { baskets: plays.map((p) => ({ at: p.u * T, ours: p.team === a.team })), cheers: a.cheers.map((c) => c * T), up: a.back ? up : null };
  return {
    T: Infinity,
    view,
    cues,
    cam,
    // (The lead as the board has it: nothing on his face against what is happening.)
    faces: () => {
      const lead = sim.score[a.team] - sim.score[a.team ? 0 : 1];
      const away = awayAt(now, { ...onFace, lead });
      return new Map([[me.i, { f: benchLook(now, { ...onFace, lead }), ball: away < 0.2, away }]]);
    },
    step(t) {
      now = t;
      const face = -Math.PI / 2;
      const w = a.back ? smooth((t - up - RISE) / WALK) : 0;
      const w2 = a.back ? smooth((t + 0.02 - up - RISE) / WALK) : 0;
      const [dx, dz] = [TABLE.x - seatX, tableZ - seatZ];
      const [vx, vz] = [((w2 - w) * dx) / 0.02, ((w2 - w) * dz) / 0.02];
      put(ents[me.i]!, seatX + dx * w, seatZ + dz * w, vx, vz, w > 0 && w < 0.97 ? Math.atan2(vx, vz) : face);
      for (const team of [0, 1] as const)
        men[team]!.forEach((e, k) => {
          const p = place(t, team, k);
          const q = place(t + 0.02, team, k);
          const [ax, az] = [(q.x - p.x) / 0.02, (q.z - p.z) / 0.02];
          const next = times.findIndex((x) => t <= x + 0.25);
          const rim = hoop(plays[next < 0 ? times.length - 1 : next]?.team ?? (home ? 1 : 0));
          const mid = Math.hypot(ax, az) > 3 ? Math.atan2(ax, az) : team === plays[next < 0 ? times.length - 1 : next]?.team ? Math.atan2(-p.x, rim - p.z) : Math.atan2(p.x, p.z - rim);
          put(e, p.x, p.z, ax, az, mid);
        });
      spare.forEach((e, k) => put(e, -24 + k * 3, home ? 8 : CT.len - 8, 0, 0, Math.PI / 2));
      // The ball: up the floor with the man who scores, then up and through as the clock gets there.
      const n = times.findIndex((x) => t <= x + 0.7);
      if (n < 0) {
        ball.state = "loose";
        ball.holder = -1;
        setBall(0, 0.4, hoop(plays.at(-1)?.team ?? 0));
        return;
      }
      const by = shooterOf(n);
      const rim = hoop(plays[n]!.team);
      const fly = plays[n]!.pts >= 3 ? 0.75 : 0.4;
      const left = times[n]! - t;
      if (left > fly) {
        ball.state = "held";
        ball.holder = by.i;
        ents[by.i]!.caught = 60;
        const q = place(t, plays[n]!.team, men[plays[n]!.team]!.indexOf(by));
        setBall(q.x, 3.6, q.z);
        return;
      }
      ball.state = "shot";
      ball.holder = -1;
      const o = place(times[n]! - fly, plays[n]!.team, men[plays[n]!.team]!.indexOf(by));
      const k = Math.min(1, 1 - left / fly);
      const drop = Math.max(0, -left);
      setBall(o.x * (1 - k), k < 1 ? 7 + 3 * k + 4 * (plays[n]!.pts >= 3 ? 6 : 1.6) * k * (1 - k) : Math.max(0.4, 10 - 16 * drop * drop), o.z + (rim - o.z) * k);
    },
  };
}

// ---------------------------------------------------------------- while the ball is dead

/** A few seconds between two plays: he and his man change places, or both teams go to their benches. */
export interface Cut {
  key: string;
  k: "out" | "in" | "timeout" | "break";
  /** His team and id, and the man he changes places with. */
  team: 0 | 1;
  id: string;
  other?: Ent["pl"] | undefined;
  /** How far along it is, in seconds. */
  t: () => number;
}
export const CUT = { out: 2.8, in: 2.8, timeout: 3.8, break: 3.4 } as const;

/** Up to speed, along, and down again: 0…1 after `t` of `T` seconds. */
const along = (t: number, T: number) => {
  const R = Math.min(0.35, T / 2);
  if (t <= 0) return 0;
  if (t >= T) return 1;
  const v = 1 / (T - R);
  return t < R ? (v * t * t) / (2 * R) : t > T - R ? 1 - (v * (T - t) ** 2) / (2 * R) : v * (t - R / 2);
};
interface Leg {
  at: number;
  T: number;
  x: number;
  z: number;
}
/** Where a man is on a walk of several legs, how fast, and which way he looks when he stands. */
function walk(from: [number, number], legs: Leg[], t: number): { x: number; z: number; vx: number; vz: number } {
  const go = (s: number) => {
    let [x, z] = from;
    for (const l of legs) {
      const k = along(s - l.at, l.T);
      x += (l.x - x) * k;
      z += (l.z - z) * k;
    }
    return [x, z] as const;
  };
  const [x, z] = go(t);
  const [x2, z2] = go(t + 0.02);
  return { x, z, vx: (x2 - x) / 0.02, vz: (z2 - z) / 0.02 };
}

/** `guest` is told where the man off the floor is. */
export function cutShow(sim: HoopSim, c: Cut, guest: (g: Guest | null) => void): HoopShot | null {
  const flip = sim.game && sim.offTeam === 1;
  const s = flip ? -1 : 1;
  const { view, ents, ball } = standIn(sim, undefined);
  const put = (e: Ent, x: number, z: number, vx: number, vz: number, yaw: number) => {
    e.x = CT.rimX + s * x;
    e.y = flip ? CT.len - z : z;
    e.vx = s * vx;
    e.vy = s * vz;
    e.dir = Math.PI / 2 - yaw + (flip ? Math.PI : 0);
  };
  const real = (e: Ent): [number, number] => [s * (e.x - CT.rimX), flip ? CT.len - e.y : e.y];
  const faceOf = (p: { vx: number; vz: number }, still: number) => (Math.hypot(p.vx, p.vz) > 1.2 ? Math.atan2(p.vx, p.vz) : still);
  const way = c.team === 0 ? 1 : -1;
  const bench = c.team === 0 ? 72 : 22;
  const table = c.team === 0 ? 51.5 : 42.5;
  const cue = (i: number, move: string, at: number, o: Partial<Cue> = {}): Cue => ({ id: String(i), move, at, flip: false, top: false, in: 0.2, ...o });
  // (The ball is with the referee.)
  Object.assign(ball, { state: "loose", holder: -1, x: CT.rimX, y: CT.half, z: 0.4 });

  if (c.k === "timeout" || c.k === "break") {
    // Everybody walks to his own bench, and his five put their heads together.
    const mine = ents.filter((e) => e.team === c.team);
    const theirs = ents.filter((e) => e.team !== c.team);
    const spot = (k: number, z: number): [number, number, number] => {
      const a = (k / 5) * Math.PI * 2 + 0.4;
      return [21.5 + Math.sin(a) * 2.95, z + Math.cos(a) * 2.95, a + Math.PI];
    };
    const zs = [bench - way * 6, (c.team === 0 ? 22 : 72) + way * 6] as const;
    // (They are already most of the way there: four seconds is the whole of it.)
    const from = (e: Ent, to: readonly [number, number, number]): [number, number] => {
      const [x, z] = real(e);
      const d = Math.hypot(to[0] - x, to[1] - z) || 1;
      const k = Math.max(0, 1 - 9 / d);
      return [x + (to[0] - x) * k, z + (to[1] - z) * k];
    };
    const men = [mine, theirs].flatMap((team, n) =>
      team.map((e, k) => {
        const to = spot(k, zs[n]!);
        return { e, to, from: from(sim.ents[e.i]!, to), at: 0.05 * ((k * 3) % 5) };
      }),
    );
    const huddle = has("pg_huddle", "nba");
    return {
      T: Infinity,
      view,
      cues: huddle ? men.map((m) => cue(m.e.i, "pg_huddle", 1.35 + m.at, { in: 0.35 })) : [],
      cam: (t) => {
        const a = 0.35 + t * 0.09;
        const r = 17 - t * 1.1;
        return { at: [21.5 - Math.cos(a) * r, 6.6 - t * 0.5, zs[0] - way * Math.sin(a) * r], look: [22.5, 3.3, zs[0]], men: 0.78, down: 0.25, ball: false };
      },
      step(t) {
        guest(null);
        for (const m of men) {
          const p = walk(m.from, [{ at: m.at, T: 1.35, x: m.to[0], z: m.to[1] }], t);
          put(m.e, p.x, p.z, p.vx, p.vz, faceOf(p, m.to[2]));
        }
      },
    };
  }

  // ── he and his man change places ──────────────────────────────────────────
  // The one who is among the ten: going out it is his man (already in the game), coming in it is he.
  const inn = ents.find((e) => e.pl.id === (c.k === "out" ? c.other?.id : c.id));
  const off = c.k === "out" ? [...sim.rosters[0], ...sim.rosters[1]].find((p) => p.id === c.id) : c.other;
  if (!inn || !off) return null;
  const MEET: [number, number] = [21.5, table];
  const five = has("e_low", "nba") ? "e_low" : has("e_five", "nba") ? "e_five" : null;
  const tall = (inn.pl.ht + off.ht) / 24;
  const gap = tall * 0.6;
  const HIT = 0.75;
  const DONE = five ? 1.45 : 0.95;
  const T = CUT[c.k];
  const seat: [number, number] = [30.4, c.team === 0 ? SEAT.home : SEAT.away];
  let moved = "";
  return {
    T: Infinity,
    view,
    cues: five ? [cue(inn.i, five, HIT - 0.42, { in: 0.16 })] : [],
    // From out on the floor, low, looking at the table: they come together in the middle of it.
    cam: (t) => {
      const k = smooth(t / T);
      return { at: [8 + k * 1.5, 5.4 - k * 0.6, table - way * (8.5 - k * 2)], look: [23 + k * 1.5, 3.2, table + way * k * 4], men: 0.78, down: 0, ball: false };
    },
    step(t) {
      // The nine others stand where the whistle found them.
      for (const e of ents) {
        if (e === inn) continue;
        const o = sim.ents[e.i]!;
        const [x, z] = real(o);
        put(e, x, z, 0, 0, Math.atan2(-x, CT.half - z));
      }
      const a = walk([27.2, table], [{ at: 0, T: HIT, x: MEET[0] + gap / 2, z: MEET[1] }, { at: DONE, T: 1.5, x: 11, z: table + way * 10 }], t);
      put(inn, a.x, a.z, a.vx, a.vz, faceOf(a, -Math.PI / 2));
      const b = walk([15, table - way * 3], [{ at: 0, T: HIT, x: MEET[0] - gap / 2, z: MEET[1] }, { at: DONE, T: 1.7, x: seat[0] - 3.5, z: seat[1] - way * 2.5 }], t);
      if (five && t >= HIT - 0.42 && t < DONE) moved = five;
      else if (t >= DONE) moved = "";
      guest({ pl: off, team: c.team, x: b.x, z: b.z, vx: b.vx, vz: b.vz, yaw: faceOf(b, Math.PI / 2), move: moved });
    },
  };
}
