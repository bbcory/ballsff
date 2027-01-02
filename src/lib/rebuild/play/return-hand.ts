/**
 * Running a kick back by hand, the rule (hits-366-kick-returns-plan.md). The screen is gameday/return-by-hand.tsx; RETURN_HAND switches it for games begun from now on.
 *
 * One decision and one run of five to eight seconds. His man has the ball; ONE lane opens in the blocks, left or right, and can be seen from the moment it begins to open
 * (`lane.x`, `lane.open` 0 to 1). In time through it he is past the first wave, and then there is one man left who stayed back. The other side ends where an average return ends.
 *
 * Field: x across (0 to 40), y the way he runs, 0 where he caught it. Pure: a seed and what the thumb did give the same run on every phone.
 */
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";

/**
 * Counted Dec 31, 2026 (return-hand-search.ts, 4,000 each). Punts are as asked for. OPEN on kickoffs: the right side is worth 5 to 7 yards (asked: 8 to 10), and an ordinary thumb goes all the way 1 in 214 times now (the league 1 in 230), since he is run down in the open (`chase`). On kickoffs they come in two waves: in one alone everybody met him about
 * 22 yards out, whichever side he took, and the lane was worth two yards.
 */
export const RETURN_HAND = { on: true };

export interface Man { x: number; y: number; vx: number; vy: number }
interface Cover extends Man { /** Seconds until he is off his block. */ held: number; /** Beaten, on the ground or going the wrong way (seconds). */ out: number; /** He stays where he is until the man with the ball is this near (yards up the field): the second wave, and the one who stays back. 0: he comes at once. */ waits: number; top: number; tried: boolean; kind: "lane" | "half" | "other" | "outside" | "second" | "last" }
export interface ReturnAsk {
  kind: "ko" | "punt";
  seed: number;
  /** Yards from where he has it to their goal line. */
  toGoal: number;
  /** His speed and his quickness, 60 to 99. */
  spd: number;
  agi: number;
}
/** What the thumb does in one step: where the stick points (-1 to 1; up the field is +y), and a swipe. */
export interface Thumb { x: number; y: number; juke?: -1 | 1 | undefined }

export const RUN = {
  /** Yards a second at 88, and what a point of speed is worth. */
  top: 8.9, perSpd: 0.035, accel: 15,
  cover: { ko: 8.86, punt: 9.08 }, last: 8.05,
  /** How far off the first wave is, and how far behind it the one who stays back. */
  wall: { ko: 22, punt: 8.1 }, behind: 18.2,
  /** Kickoffs: how far behind the first wave the second one stands (three men, staggered), and how much nearer the ones in front of the wrong side have come. */
  second: 15.9, early: 8.65,
  /** When the lane begins to open, how long that takes, how long it stays, and how wide it is. */
  lane: { from: { ko: 0.46, punt: 0.18 }, takes: 0.6, stays: 3.48, wide: 5.49 },
  /** How long a block holds: at the lane, in front of the other side where they come free (the wrong way to go), and everywhere else (from, and up to so much more). */
  holds: { lane: [3.13, 0.9], half: [0.6, 0.9], other: [1.09, 0.9] },
  /** A hand on him this near; and the part of those he runs through. */
  reach: 0.86, slips: 0.11,
  /** In the open behind everybody, he is run down from an angle: what those still on their feet gain on him, yards a second. Kickoffs only. */
  chase: 0.15,
  /** A swipe works on a man this far off. It costs him some of his pace, and the next one is this long away. */
  juke: { near: 1.2, far: 3.8, keeps: 0.92, rest: 0.6, fools: 0.56, out: 1.66, /** On a punt. (At the kickoff's share a very good thumb went all the way 1 time in 31; now 1 in 52, an ordinary one 1 in 167.) */ onPunt: 0.42 },
} as const;

const W = 40, DT = 1 / 60, clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
function toward(m: Man, tx: number, ty: number, speed: number, accel: number, dt: number) {
  const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy) || 1, ax = (dx / d) * speed - m.vx, ay = (dy / d) * speed - m.vy, a = Math.hypot(ax, ay) || 1, k = Math.min(1, (accel * dt) / a);
  (m.vx += ax * k), (m.vy += ay * k), (m.x = clamp(m.x + m.vx * dt, 0.3, W - 0.3)), (m.y += m.vy * dt);
}

export class ReturnRun {
  readonly man: Man = { x: 20, y: 0, vx: 0, vy: 0 };
  readonly cover: Cover[] = [];
  readonly lane: { side: -1 | 1; x: number; y: number; open: number };
  t = 0;
  over: { yards: number; td: boolean; /** Who got him, and how far off the middle of the lane that was. */ by?: string; off?: number } | null = null;
  private readonly dice: Rng;
  private readonly top: number;
  private nextJuke = 0;
  private readonly opens: number;
  constructor(readonly ask: ReturnAsk, private readonly rule: typeof RUN = RUN) {
    const d = (this.dice = makeRng(mixSeed(ask.seed, "return"))), ko = ask.kind === "ko", side = d.next() < 0.5 ? -1 : 1;
    this.top = rule.top + (ask.spd - 88) * rule.perSpd;
    this.opens = rule.lane.from[ask.kind] + d.next() * 0.35;
    // The first wave: ten yards deep, in lanes across the field. On a punt two of them are nearly there.
    const wall = rule.wall[ask.kind];
    this.lane = { side, x: 20 + side * (5.5 + d.next() * 5), y: wall, open: 0 };
    const n = ko ? 7 : 8;
    for (let i = 0; i < n; i++) {
      const x = 3.5 + (33 * i) / (n - 1) + (d.next() - 0.5) * 1.6, by = Math.abs(x - this.lane.x) < rule.lane.wide / 2 + 3.5, trap = !by && Math.abs(x - (40 - this.lane.x)) < 4.2, [a, b] = by ? rule.holds.lane : trap ? rule.holds.other : rule.holds.half;
      this.cover.push({ x, y: wall + 2 + d.next() * 4 - (ko && trap ? rule.early : 0), vx: 0, vy: 0, held: a + d.next() * b, out: 0, waits: 0, top: rule.cover[ask.kind] + (d.next() - 0.5) * 0.8, tried: false, kind: by ? "lane" : trap ? "other" : "half" });
    }
    if (ko) for (const s of [-1, 0, 1]) this.cover.push({ x: 20 + s * (9 + d.next() * 4) + (d.next() - 0.5) * 3, y: wall + rule.second + (s ? d.next() * 3 : 4 + d.next() * 2), vx: 0, vy: 0, held: 0, out: 0, waits: 11, top: rule.cover.ko + 0.2 + (d.next() - 0.5) * 0.6, tried: false, kind: "second" });
    if (!ko) for (const s of [-1, 1]) this.cover.push({ x: 20 + s * (7 + d.next() * 3), y: 7 + d.next() * 4, vx: 0, vy: 0, held: s === side ? 0.9 + d.next() * 0.8 : 0.1 + d.next() * 0.4, out: 0, waits: 0, top: 8.7, tried: false, kind: "outside" });
    this.cover.push({ x: 20 + (d.next() - 0.5) * 8, y: wall + rule.behind, vx: 0, vy: 0, held: 0, out: 0, waits: 13, top: rule.last + (d.next() - 0.5) * 0.6, tried: false, kind: "last" });
  }
  step(thumb: Thumb, dt = DT) {
    if (this.over) return;
    const { rule, man, lane, dice } = this;
    this.t += dt;
    lane.open = clamp((this.t - this.opens) / rule.lane.takes, 0, 1) * clamp((this.opens + rule.lane.takes + rule.lane.stays - this.t) / 0.4, 0, 1);
    this.nextJuke -= dt;
    const m = Math.hypot(thumb.x, thumb.y), to = m > 0.1 ? [thumb.x / m, thumb.y / m] : [0, 0.6];
    if (thumb.juke && this.nextJuke <= 0) {
      this.nextJuke = rule.juke.rest;
      const near = this.cover.filter((c) => c.out <= 0 && c.held <= 0).map((c) => ({ c, d: Math.hypot(c.x - man.x, c.y - man.y) })).sort((a, b) => a.d - b.d)[0];
      if (near && near.d > rule.juke.near && near.d < rule.juke.far && !near.c.tried) {
        near.c.tried = true;
        if (dice.next() < (this.ask.kind === "ko" ? rule.juke.fools : rule.juke.onPunt) + (this.ask.agi - 85) * 0.008) near.c.out = rule.juke.out;
      }
      (man.vx = man.vx * rule.juke.keeps + thumb.juke * 3.2), (man.vy *= rule.juke.keeps);
    }
    toward(man, man.x + to[0]! * 5, man.y + to[1]! * 5, this.top * Math.min(1, m > 0.1 ? m : 0.6), rule.accel, dt);
    for (const c of this.cover) {
      if (c.out > 0) { (c.out -= dt), (c.vx *= 0.9), (c.vy *= 0.9); continue; }
      const gap = Math.hypot(c.x - man.x, c.y - man.y);
      if (c.held > 0) {
        c.held -= dt;
        // (On his block: driven off the lane where it opens, drifting down toward him anywhere else.)
        const off = c.x - lane.x, wide = rule.lane.wide / 2 + 1.2;
        if (Math.abs(off) < wide && lane.open > 0) c.x += (off < 0 ? -1 : 1) * 4 * dt;
        c.y -= 1.6 * dt;
      } else if (c.waits && man.y < c.y - c.waits) toward(c, c.kind === "last" ? 20 + (man.x - 20) * 0.6 : c.x + (man.x - c.x) * 0.2, Math.max(man.y + c.waits, c.y - 1), c.kind === "last" ? 4.5 : 3, 14, dt);
      else {
        // Where he will be, not where he is.
        const lead = Math.min(1.6, gap / c.top) * 0.85;
        const top = this.ask.kind === "ko" && man.y > rule.wall.ko + rule.second + 8 ? Math.max(c.top, this.top + rule.chase) : c.top;
        toward(c, clamp(man.x + man.vx * lead, 0.5, W - 0.5), man.y + man.vy * lead, top, 14, dt);
      }
      // (A blocked man still gets an arm out, if he comes right by him.)
      if (gap < rule.reach * (c.held > 0 ? 0.62 : 1)) {
        if (dice.next() < rule.slips + (this.ask.agi - 85) * 0.004) { c.out = 1; continue; }
        return void (this.over = { yards: Math.max(0, Math.round(man.y)), td: false, by: `${c.kind}${c.held > 0 ? " on his block" : ""}`, off: man.x - lane.x });
      }
    }
    if (man.y >= this.ask.toGoal) this.over = { yards: this.ask.toGoal, td: true };
    else if (man.x < 0.5 || man.x > W - 0.5 || this.t > 16) this.over = { yards: Math.max(0, Math.round(man.y)), td: false };
  }
}

/** Made-up thumbs, for the count. `sees`: how surely he reads the lane, `slow`: seconds until he does, `times`: how surely his swipe comes at the right moment, `shaky`: how far the stick is off. */
export const THUMBS = {
  ordinary: { sees: 0.62, slow: 0.5, times: 0.3, shaky: 0.4 },
  good: { sees: 0.8, slow: 0.36, times: 0.5, shaky: 0.25 },
  best: { sees: 0.95, slow: 0.24, times: 0.75, shaky: 0.12 },
} as const;
export type ThumbKind = keyof typeof THUMBS;

/** The run with one of them on the stick. */
export function runBack(ask: ReturnAsk, kind: ThumbKind, rule: typeof RUN = RUN): { yards: number; td: boolean; secs: number; right: boolean; by?: string; off?: number } {
  const run = new ReturnRun(ask, rule), h = THUMBS[kind], d = makeRng(mixSeed(ask.seed, `thumb:${kind}`)), right = d.next() < h.sees;
  let seen = -1, wob = 0, held: Cover | null = null;
  while (!run.over) {
    const { man, lane } = run;
    if (seen < 0 && lane.open > 0.15) seen = run.t + h.slow * (0.7 + d.next() * 0.6);
    if (Math.floor(run.t * 60) % 12 === 0) wob = (d.next() - 0.5) * 2 * h.shaky;
    let x = 0, y = 1, juke: -1 | 1 | undefined;
    const goes = seen >= 0 && run.t >= seen;
    if (goes && man.y < lane.y + 5) (x = (right ? lane.x : 40 - lane.x) - man.x), (y = Math.max(1.5, lane.y + 3 - man.y));
    else {
      // Away from the nearest free man in front of him, and up the field.
      const near = run.cover.filter((c) => c.out <= 0 && c.held <= 0 && c.y > man.y - 1).map((c) => ({ c, d: Math.hypot(c.x - man.x, c.y - man.y) })).sort((a, b) => a.d - b.d)[0];
      if (near && near.d < 10) x = (man.x >= near.c.x ? 1 : -1) * clamp((10 - near.d) / 7, 0, 1) * 1.1;
      if (man.x < 3) x = Math.max(x, 0.4);
      if (man.x > W - 3) x = Math.min(x, -0.4);
    }
    const n = run.cover.filter((c) => c.out <= 0 && c.held <= 0).map((c) => ({ c, d: Math.hypot(c.x - man.x, c.y - man.y) })).sort((a, b) => a.d - b.d)[0];
    if (n && n.d < 3 && n.c !== held && n.c.y > man.y) (held = n.c), d.next() < h.times && (juke = man.x >= n.c.x ? 1 : -1);
    const a = Math.atan2(x, y) + wob * 0.6;
    run.step({ x: Math.sin(a), y: Math.cos(a), juke });
  }
  return { ...run.over, secs: run.t, right };
}
