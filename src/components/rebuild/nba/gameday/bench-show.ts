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
import { has } from "../../athlete/packs";
import { standIn, type HoopShot } from "./pregame/basketball-show";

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
const SEAT = { x: 32.1, home: 62.2, away: 31.8 } as const;
const TABLE = { x: 28.6, home: 55.4, away: 38.6 } as const;
/** The last of it: up off the bench and over to the table. */
const RISE = 0.75;
const WALK = 1.6;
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
export function benchShow(sim: HoopSim, a: Aside): HoopShot | null {
  const me = sim.ents.find((e) => e.pl.id === a.id) ?? null;
  const sit = pick("b_sit", "w_knees", "pg_lean");
  if (!me || !sit) return null;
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
  const seatX = seated ? SEAT.x : SEAT.x - 2.2;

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
  if (clap) for (const c of a.cheers) if (c * T > 1 && c * T < up - 1.2) cues.push(cue(me.i, clap, c * T), cue(me.i, sit, c * T + 1.1));
  if (a.back) {
    if (stand) cues.push(cue(me.i, stand, up, { in: 0.12 }));
    if (wait) cues.push(cue(me.i, wait, T - 0.1, { in: 0.3 }));
  }
  cues.sort((x, y) => x.at - y.at);

  const cam = (t: number) => {
    // Down the bench past him to the basket; a slow push in, and a step back as he comes to the table.
    const k = smooth(t / Math.max(1, up));
    const b = a.back ? smooth((t - up) / (RISE + WALK)) : 0;
    const at: [number, number, number] = [30.4 + k * 0.5 - b * 2.2, 5.3 - k * 0.7 + b * 0.9, seatZ - way * (10.2 - k * 1.6 + b * 5.4)];
    const look: [number, number, number] = [seatX - 5.2 + k * 1.2 - b * 1.5, 3.9 + b * 0.5, seatZ + way * (4 - b * 7)];
    return { at, look, men: 0.95, down: 0, ball: true };
  };

  return {
    T: Infinity,
    view,
    cues,
    cam,
    step(t) {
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
