/**
 * Career, the last horn (arcade): those who won come together round the man who decided it, two of them bump or slap hands, the others
 * are glad round them; those who lost walk off. Lost it himself: he stays where he is, looks at the floor or claps for the others, and
 * nobody makes much of it. Only where they are drawn: the game is over and in the books. The Park has its own (street.ts `WalkOff`).
 */
import { DUO } from "./duo";
import { roll } from "./finishes";
import type { Drawn, Off } from "./street";

export interface Ending {
  /** Which team won it. */
  won: 0 | 1;
  /** His own man, and who decided it (player ids). */
  me: string;
  hero: string;
  /** Close, or it meant something: one step bigger. */
  big: boolean;
  /** Every one of the losers with his head down (no hands behind it: from behind a card that reads as arms up). */
  down?: boolean;
}
export interface Man extends Off {
  wt: number;
}
/** How fast they come to him, and how the others go (feet a second). */
const RUN = 15;
const WALK = 4.4;
/** Hips from him, in heights, for those round the two of them. */
const ROUND = 0.72;
/** The two don't wait longer for each other than this (seconds). */
const LATE = 1.3;
/** Nearer than this to an end line nobody comes together: there is the post. */
const DEEP = 10;
/** As far to the side as anybody walks. */
const WIDE = 21;

const TWO = { big: ["e_bump", "e_bump", "e_fore"], small: ["e_five", "e_low", "e_fists", "e_shake", "e_bump"] };
const GLAD = { big: ["e_jumps", "e_leap", "e_knees", "e_towel", "e_jumps", "e_hype"], small: ["e_clap", "e_fist", "e_towel", "e_point", "e_hype"] };
const HERO = { big: ["e_roar", "e_jumps", "e_spin", "e_beat"], small: ["e_fist", "e_pull", "e_point", "e_clap"] };
const QUIET = ["e_clap", "e_fist", "e_clap", "e_point"];
/** His own night, lost. */
const FLOOR = ["e_down", "e_clap", "e_down"];

export class NightEnd {
  private t = 0;
  private readonly at: Drawn[];
  private readonly busy: number[];
  private readonly turn: number[];
  private spot: ([number, number] | null)[] | null = null;
  private pair = -1;
  private met = -1;
  private readonly hero: number;
  private readonly mine: number;
  private readonly us: boolean;
  /** `long` = how many courts' feet there are from one end line to the other; `start` begins a move for him, `secs` says how long it takes. */
  constructor(private readonly men: readonly Man[], private readonly end: Ending, private readonly long: number, private readonly has: (id: string) => boolean, private readonly secs: (id: string) => number, private readonly start: (i: number, id: string) => void) {
    this.at = men.map(() => ({ x: 0, z: 0, vx: 0, vz: 0, yaw: null, gait: "" }));
    this.busy = men.map(() => 0);
    this.turn = men.map(() => 0);
    this.mine = men.findIndex((m) => m.id === end.me);
    this.us = !!men[this.mine]?.won;
    const h = men.findIndex((m) => m.id === end.hero && m.won);
    this.hero = h >= 0 ? h : men.findIndex((m) => m.won);
  }
  private pick(l: readonly string[], i: number, k: number) {
    const l2 = l.filter(this.has);
    const from = Math.floor(roll("end", this.men[0]!.id) * l2.length);
    return l2.length ? l2[(from + i * 2 + k) % l2.length]! : "e_clap";
  }
  private does(i: number, l: readonly string[]) {
    const id = this.pick(l, i, this.turn[i]!++);
    this.start(i, id);
    this.busy[i] = this.t + this.secs(id) + 0.1 + roll("rest", this.men[i]!.id, this.turn[i]!) * 0.25;
  }
  /** Who comes to stand where: his nearest teammate face to face with him, the rest round the two on the sides they come from. */
  private places(men: readonly Man[]) {
    const h = men[this.hero]!;
    const [cx, cz] = [Math.max(-WIDE + 5, Math.min(WIDE - 5, h.x)), Math.max(DEEP, Math.min(this.long - DEEP, h.z))];
    const near = men.flatMap((m, i) => (m.won && i !== this.hero ? [{ i, d: Math.hypot(m.x - cx, m.z - cz) }] : [])).sort((a, b) => a.d - b.d);
    const spot: ([number, number] | null)[] = men.map(() => null);
    this.pair = near[0]?.i ?? -1;
    const two = men[this.pair];
    if (!two) return ((spot[this.hero] = [cx, cz]), spot);
    const wide = (m: Man) => Math.max(0, Math.min(1, (m.wt - 200) / 90)) * 0.05;
    const id = this.duo();
    const gap = ((DUO[id] ?? 0.6) + wide(h) + wide(two)) * ((h.tall + two.tall) / 2);
    const d = Math.max(0.01, Math.hypot(two.x - cx, two.z - cz));
    // (Across the picture as well as he can: one behind the other only one of them is seen.)
    let [ux, uz] = [(two.x - cx) / d, (two.z - cz) / d];
    if (Math.abs(ux) < 0.7) [ux, uz] = [(ux < 0 ? -1 : 1) * 0.7, (uz < 0 ? -1 : 1) * 0.71];
    spot[this.hero] = [cx - (ux * gap) / 2, cz - (uz * gap) / 2];
    spot[this.pair] = [cx + (ux * gap) / 2, cz + (uz * gap) / 2];
    // The rest: a place each on a ring, off the line of the two, the one nearest to where he comes from.
    const free = [0.5, -0.5, 0.18, -0.18, 0.82, -0.82].map((u) => Math.atan2(ux, uz) + u * Math.PI);
    for (const { i } of near.slice(1)) {
      const from = Math.atan2(men[i]!.x - cx, men[i]!.z - cz);
      free.sort((a, b) => Math.abs(turn(a - from)) - Math.abs(turn(b - from)));
      const a = free.shift()!;
      const r = (ROUND * men[i]!.tall + gap / 2) * 0.95;
      spot[i] = [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
    }
    return spot;
  }
  /** Where the picture goes, from where it was (scene, feet): nearer, to the two of them or to him alone, past whoever stands in the way. */
  seen(from: readonly [number, number], back = 1): { at: [number, number, number]; look: [number, number, number] } {
    const s = this.spot ?? this.men.map(() => null);
    const own = this.men[this.mine];
    const [h, p] = [s[this.hero], s[this.pair]];
    const [x, z] = this.us || !own ? (h && p ? [(h[0] + p[0]) / 2, (h[1] + p[1]) / 2] : (h ?? [0, this.long / 2])) : [own.x, own.z];
    const far = (this.us ? (this.end.big ? 25 : 27) : 24) * back;
    const a0 = Math.atan2(from[0] - x, from[1] - z);
    let best = a0;
    let least = 1e9;
    for (const k of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) {
      const a = a0 + k;
      const [ux, uz] = [Math.sin(a), Math.cos(a)];
      let cost = Math.abs(k) * 0.8;
      this.men.forEach((m, i) => {
        if ((this.us && (i === this.hero || i === this.pair)) || (!this.us && i === this.mine)) return;
        const [mx, mz] = s[i] ?? [m.x, m.z];
        const along = (mx - x) * ux + (mz - z) * uz;
        const off = Math.abs((mx - x) * uz - (mz - z) * ux);
        if (along > 1 && along < far + 3) cost += Math.max(0, 1 - off / 3.4) * (1 + along / far);
      });
      if (cost < least) [least, best] = [cost, a];
    }
    return { at: [x + Math.sin(best) * far, this.us ? 9.5 : 10.5, z + Math.cos(best) * far], look: [x, 4.2, z] };
  }
  /** How far the picture is on its way there (0 to 1). */
  get near() {
    const u = Math.max(0, Math.min(1, (this.t - 0.1) / 1.1));
    return u * u * (3 - 2 * u);
  }
  private duo() {
    const l = (this.end.big && this.us ? TWO.big : TWO.small).filter(this.has);
    return l[Math.floor(roll("two", this.men[0]!.id, this.men[this.hero]?.id ?? "") * l.length)] ?? "";
  }
  /** Once a frame: as `WalkOff.step`. */
  step(men: readonly Man[], dt: number): readonly Drawn[] {
    this.t += dt;
    if (this.hero < 0) return this.at;
    this.spot ??= this.places(men);
    const { t, spot } = this;
    const big = this.end.big && this.us;
    const [hx, hz] = spot[this.hero]!;
    const [px, pz] = spot[this.pair] ?? [hx, hz];
    const [mx, mz] = [(hx + px) / 2, (hz + pz) / 2];
    const place = (i: number) => [men[i]!.x + this.at[i]!.x, men[i]!.z + this.at[i]!.z] as const;
    const away = (i: number) => {
      const s = spot[i];
      const [x, z] = place(i);
      return s ? Math.hypot(s[0] - x, s[1] - z) : 99;
    };
    men.forEach((m, i) => {
      const d = this.at[i]!;
      const [x, z] = place(i);
      const two = i === this.hero || i === this.pair;
      let to: readonly [number, number] | null = null;
      let pace = RUN;
      d.gait = "";
      d.yaw = null;
      if (m.free && m.won) {
        // (Somebody else's night: the two of them only, the others are glad where they are.)
        if (this.us || two) to = spot[i]!;
        if (away(i) < 2.6) d.yaw = two && this.pair >= 0 ? Math.atan2((i === this.hero ? px : hx) - x, (i === this.hero ? pz : hz) - z) : Math.atan2(mx - x, mz - z);
        // (Too far off to get there in time: it is good where he is.)
        if (!two && !this.end.down && t > 1.3 && away(i) > 0.7) to = spot[i] = [x + d.vx * 0.2, z + d.vz * 0.2];
        const there = to === null || away(i) < 0.7;
        if (this.busy[i]! <= t && t > 0.12) {
          if (!two && there) this.does(i, this.us ? (big ? GLAD.big : GLAD.small) : QUIET);
          else if (two && (this.met >= 0 || t > LATE)) this.does(i, i === this.hero ? (big ? HERO.big : HERO.small) : big ? GLAD.big : GLAD.small);
        }
      } else if (m.free && i === this.mine) {
        // (He doesn't go anywhere yet.)
        if (this.busy[i]! <= t && t > 0.35) this.does(i, FLOOR);
      } else if (m.free && t > 0.3 + roll("goes", m.id) * 0.6) {
        const side = Math.abs(m.x - mx) > 2 ? Math.sign(m.x - mx) : roll("side", m.id) < 0.5 ? -1 : 1;
        to = [side * WIDE, Math.max(DEEP, Math.min(this.long - DEEP, m.z + (m.z < this.long / 2 ? 6 : -6)))];
        pace = WALK;
        d.gait = this.end.down || (i % 2 ? roll("lost", m.id) < 0.85 : roll("lost", m.id) < 0.6) ? "gutted" : "hands";
      }
      const [dx, dz] = to ? [to[0] - x, to[1] - z] : [0, 0];
      const far = Math.hypot(dx, dz);
      const v = to ? Math.min(pace, far * 4.2) : 0;
      let [wx, wz] = far > 0.05 ? [(dx / far) * v, (dz / far) * v] : [0, 0];
      // (A loser goes round the huddle, not through it.)
      if (to && !m.won && this.end.down) {
        const r = Math.max(0.5, Math.hypot(x - mx, z - mz));
        const push = Math.max(0, 1 - r / 9) * 11;
        wx += ((x - mx) / r) * push;
        wz += ((z - mz) / r) * push;
      }
      // Nobody through anybody: round the two in the middle, and off each other.
      if (to)
        men.forEach((_, k) => {
          if (k === i || (two && (k === this.hero || k === this.pair))) return;
          const [ox, oz] = place(k);
          const r = Math.max(0.3, Math.hypot(x - ox, z - oz));
          const push = Math.max(0, 1 - r / 3.4) * (m.won ? 7 : 6);
          // (A little to his right of him as well, or two who are head on stay head on.)
          wx += ((x - ox) / r) * push - ((z - oz) / r) * push * 0.5;
          wz += ((z - oz) / r) * push + ((x - ox) / r) * push * 0.5;
        });
      const [ax, az] = [wx - d.vx, wz - d.vz];
      const a = Math.hypot(ax, az);
      const k = a > 0 ? Math.min(1, ((m.won ? 42 : 12) * dt) / a) : 0;
      d.vx += ax * k;
      d.vz += az * k;
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      if (d.yaw === null && Math.hypot(d.vx, d.vz) > 0.8) d.yaw = Math.atan2(d.vx, d.vz);
    });
    // The two have come together: hands or chests.
    if (this.met < 0 && this.pair >= 0 && men[this.hero]!.free && men[this.pair]!.free && away(this.hero) < 0.9 && away(this.pair) < 0.9) {
      this.met = t;
      const id = this.duo();
      if (id)
        for (const i of [this.hero, this.pair]) {
          this.start(i, id);
          this.busy[i] = t + this.secs(id) + 0.05;
        }
    }
    return this.at;
  }
}
const turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
