/**
 * Jump In — one down of football, simulated 60 times a second. Pure: no
 * drawing, no browser. The screen feeds it the user's inputs (snap, move the
 * quarterback, throw, steer) and draws what it reports.
 *
 * Phase A: pass plays. Ratings set the limits — arm power is ball speed and
 * range, accuracy is how far the ball lands from where it was aimed, the line
 * against the rush is pocket time, route running against coverage is
 * separation, awareness is how early and how truthfully the quarterback sees
 * who's open.
 */
import type { Rng } from "../../games/rng";
import type { Lineup } from "../depth";
import type { AttrKey, Player } from "../types";
import { ALIGN, FIELD_W, MID, OL_X, ZONES, type DefLook, type PassPlay, type Route, type Slot } from "./design";

export const DT = 1 / 60;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const A = (p: Player | undefined, k: AttrKey, d = 62) => p?.a[k] ?? d;
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);

export type Pose = "set" | "run" | "block" | "rush" | "drop" | "throw" | "catch" | "down" | "cover";

export interface Ent {
  id: string;
  p: Player;
  side: "o" | "d";
  /** QB, WR1, WR2, SLOT, TE, RB, OL0–4 / DL0–3, LB1, LB2, CB1–3, S1, S2. */
  role: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Facing, radians (0 = downfield). */
  dir: number;
  pose: Pose;
  top: number;
  accel: number;
  // routes
  sx: number;
  sy: number;
  wp: number;
  slow: number;
  done: boolean;
  // rush / block
  mark?: string;
  winAt?: number;
  free?: boolean;
  // coverage
  man?: string;
  react: number;
  stun: number;
}

export type Ring = 0 | 1 | 2; // covered, contested, open

export type ThrowKind = "bullet" | "touch" | "lob";

export interface Ball {
  x: number;
  y: number;
  /** Height for drawing (0 = on the ground / in hands). */
  z: number;
  held: string | null;
  air: null | { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; peak: number; to: string; kind: ThrowKind };
}

export interface PlayResult {
  kind: "pass" | "inc" | "int" | "sack" | "away";
  yards: number;
  /** Air yards past the line. */
  air: number;
  target?: string;
  by?: string;
  td: boolean;
  note: string;
}

export type Phase = "pre" | "live" | "air" | "run" | "done";

export interface PlayOptions {
  off: Lineup;
  def: Lineup;
  play: PassPlay;
  look: DefLook;
  /** Yards from the offense's goal line. */
  los: number;
  rng: Rng;
  /** Slower rush and more forgiving windows (assists / difficulty). */
  ease?: number;
}

export class PlaySim {
  ents: Ent[] = [];
  byId = new Map<string, Ent>();
  ball: Ball = { x: MID, y: -0.5, z: 0, held: null, air: null };
  phase: Phase = "pre";
  t = 0;
  result: PlayResult | null = null;
  rings: Record<string, Ring> = {};
  /** 0 clean … 1 about to be hit. */
  pressure = 0;
  /** Moments for the screen to react to (sound, shake): drained by the screen. */
  events: string[] = [];
  private ringAt = 0;
  private qbMove: [number, number] = [0, 0];
  private steer = 0;
  private hist: { t: number; pos: Record<string, [number, number]> }[] = [];
  private catchY = 0;
  private runT = 0;
  readonly o: PlayOptions;
  readonly qb: Ent;
  readonly targets: Ent[];

  constructor(o: PlayOptions) {
    this.o = o;
    const { off, def } = o;
    const add = (p: Player | undefined, side: "o" | "d", role: string, x: number, y: number): Ent | null => {
      if (!p) return null;
      const e: Ent = {
        id: p.id, p, side, role, x, y, vx: 0, vy: 0, dir: side === "o" ? 0 : Math.PI, pose: "set",
        top: 5.4 + (A(p, "spd", 65) - 60) * 0.1, accel: 15 + (A(p, "acc", 65) - 60) * 0.3,
        sx: x, sy: y, wp: 0, slow: 0, done: false, react: 0, stun: 0,
      };
      this.ents.push(e);
      this.byId.set(e.id, e);
      return e;
    };
    // Offense.
    const ol = [off.OT[0], off.IOL[0], off.IOL[1], off.IOL[2], off.OT[1]];
    ol.forEach((p, i) => add(p, "o", `OL${i}`, OL_X[i] as number, -0.6));
    this.qb = add(off.QB, "o", "QB", ...ALIGN.QB) as Ent;
    const slots: [Slot, Player | undefined][] = [["WR1", off.WR[0]], ["WR2", off.WR[1]], ["SLOT", off.WR[2] ?? off.TE[1]], ["TE", off.TE[0]], ["RB", off.RB[0]]];
    this.targets = slots.map(([s, p]) => add(p, "o", s, ...ALIGN[s])).filter((e): e is Ent => !!e);
    // Defense.
    const dl = [def.EDGE[0], def.IDL[0], def.IDL[1], def.EDGE[1]];
    dl.forEach((p, i) => add(p, "d", `DL${i}`, 16.2 + i * 2.5, 1));
    const press = o.look === "blitz" || o.look === "man";
    add(def.LB[0], "d", "LB1", 16.5, 4.5);
    add(def.LB[1], "d", "LB2", 24, 4.5);
    add(def.CB[0], "d", "CB1", 4.5, press ? 2.5 : 6.5);
    add(def.CB[1], "d", "CB2", 35.5, press ? 2.5 : 6.5);
    add(def.CB[2] ?? def.S[1], "d", "CB3", 30.5, press ? 3 : 5.5);
    add(def.S[0], "d", "S1", o.look === "deep" ? 14 : MID, 13);
    add(def.S[1] ?? def.CB[2], "d", "S2", o.look === "deep" ? 26 : o.look === "zone" ? 9 : 24, o.look === "deep" ? 13 : 9);
    // De-duplicate a player used twice when a roster is thin.
    const seen = new Set<string>();
    this.ents = this.ents.filter((e) => (seen.has(e.id + e.side) ? false : (seen.add(e.id + e.side), true)));
    this.assign();
    this.ball.x = this.qb.x;
    this.ball.y = -0.5;
    for (const r of this.targets) this.rings[r.id] = 1;
  }

  private role(side: "o" | "d", role: string) {
    return this.ents.find((e) => e.side === side && e.role === role);
  }

  /** Who covers whom, who rushes, who blocks. */
  private assign() {
    const { look, rng } = this.o;
    const ease = this.o.ease ?? 0;
    const rushers = this.ents.filter((e) => e.side === "d" && e.role.startsWith("DL"));
    if (look === "blitz") {
      const lb = this.role("d", "LB1");
      if (lb) rushers.push(lb);
    }
    const blockers = this.ents.filter((e) => e.side === "o" && e.role.startsWith("OL"));
    const free = [...blockers];
    for (const r of rushers) {
      r.pose = "rush";
      // Nearest unassigned blocker.
      free.sort((a, b) => Math.abs(a.x - r.x) - Math.abs(b.x - r.x));
      const b = free.shift();
      if (b) {
        r.mark = b.id;
        b.mark = r.id;
        const rush = Math.max(A(r.p, "prp"), A(r.p, "prf"));
        r.winAt = clamp(2.85 + (A(b.p, "pbk") - rush) * 0.07 + rng.normal() * 0.7 + ease, 1.4, 7);
      } else {
        // Unblocked: he's coming.
        r.winAt = 1.1 + ease * 0.5;
      }
    }
    const man = (d: string, o: string) => {
      const de = this.role("d", d);
      const oe = this.role("o", o);
      if (de && oe) de.man = oe.id;
    };
    if (look === "man" || look === "blitz") {
      man("CB1", "WR1");
      man("CB2", "WR2");
      man("CB3", "SLOT");
      man("LB2", "TE");
      if (look === "man") man("LB1", "RB");
      else man("S2", "RB");
    }
  }

  // ------------------------------------------------ inputs

  snap() {
    if (this.phase !== "pre") return;
    this.phase = "live";
    this.ball.held = this.qb.id;
    this.events.push("snap");
  }

  /** Move the quarterback in the pocket: a direction with length 0–1. */
  moveQb(dx: number, dy: number) {
    const m = Math.hypot(dx, dy);
    this.qbMove = m > 1 ? [dx / m, dy / m] : [dx, dy];
  }

  /** Steer the runner after the catch: −1 left … 1 right. */
  steerRun(v: number) {
    this.steer = clamp(v, -1, 1);
  }

  throwAway() {
    if (this.phase !== "live") return;
    this.finish({ kind: "away", yards: 0, air: 0, td: false, note: "Thrown away" });
  }

  /**
   * Throw to a receiver. `hold` (seconds the finger stayed down) picks bullet,
   * touch or lob; `lead` nudges the aim in yards.
   */
  throwTo(id: string, hold = 0, lead: [number, number] = [0, 0]) {
    if (this.phase !== "live") return false;
    const r = this.byId.get(id);
    if (!r || !this.targets.includes(r)) return false;
    const qb = this.qb;
    const P = qb.p;
    const kind: ThrowKind = hold < 0.18 ? "bullet" : hold < 0.45 ? "touch" : "lob";
    const v = (17 + (A(P, "thp", 75) - 60) * 0.22) * (kind === "bullet" ? 1 : kind === "touch" ? 0.84 : 0.68);
    const range = 30 + (A(P, "thp", 75) - 60) * 0.85;
    // Where will he be when the ball gets there?
    let T = 0.5;
    let aim: [number, number] = [r.x, r.y];
    for (let i = 0; i < 4; i++) {
      aim = this.future(r, T + 0.12);
      T = dist(qb.x, qb.y, aim[0], aim[1]) / v;
    }
    let tx = aim[0] + clamp(lead[0], -4, 4);
    let ty = aim[1] + clamp(lead[1], -4, 4);
    const depth = Math.max(0, ty);
    const accKey: AttrKey = depth < 10 ? "ths" : depth < 20 ? "thm" : "thd";
    const ease = this.o.ease ?? 0;
    let sigma = (0.3 + (92 - A(P, accKey, 75)) * 0.045 + depth * 0.03 + Math.max(0, depth - 16) * 0.07) * (kind === "lob" ? 1.15 : 1);
    if (this.pressure > 0.55) sigma *= 1.7 - (A(P, "tup", 70) - 70) * 0.015;
    if (Math.hypot(qb.vx, qb.vy) > 2) sigma *= 1.3 - (A(P, "tor", 70) - 70) * 0.01;
    sigma = Math.max(0.2, sigma * (1 - ease * 0.25));
    tx += this.o.rng.normal() * sigma;
    ty += this.o.rng.normal() * sigma;
    // Out of his range: the ball dies short.
    const d = dist(qb.x, qb.y, tx, ty);
    if (d > range) {
      tx = qb.x + ((tx - qb.x) * range) / d;
      ty = qb.y + ((ty - qb.y) * range) / d;
    }
    const d2 = dist(qb.x, qb.y, tx, ty);
    const peak = kind === "bullet" ? 0.9 + d2 * 0.035 : kind === "touch" ? 1.6 + d2 * 0.09 : 2.6 + d2 * 0.15;
    this.ball.air = { x0: qb.x, y0: qb.y, x1: tx, y1: ty, t: 0, dur: Math.max(0.25, d2 / v), peak, to: r.id, kind };
    this.ball.held = null;
    this.phase = "air";
    qb.pose = "throw";
    qb.dir = Math.atan2(tx - qb.x, ty - qb.y);
    // Defenders see it and break, each after his own reaction time.
    for (const e of this.ents) if (e.side === "d" && e.pose !== "rush") e.react = clamp(0.36 - (Math.max(A(e.p, "zon"), A(e.p, "man")) - 70) * 0.006 + ease * 0.08, 0.12, 0.55);
    this.events.push(`throw:${kind}`);
    return true;
  }

  // ------------------------------------------------ helpers

  private routeOf(e: Ent): Route | null {
    return (this.o.play.routes as Record<string, Route | undefined>)[e.role] ?? null;
  }

  private wpAt(e: { sx: number; sy: number }, route: Route, i: number): [number, number] {
    const pt = route.pts[Math.min(i, route.pts.length - 1)] as [number, number];
    const inward = e.sx < MID ? 1 : -1;
    return [clamp(e.sx + pt[0] * inward, 1, FIELD_W - 1), e.sy + pt[1]];
  }

  /** Advance a route runner by dt (used for the real player and for predicting where he'll be). */
  private runRoute(s: { x: number; y: number; sx: number; sy: number; wp: number; slow: number; done: boolean; top: number; p: Player }, route: Route, dt: number) {
    if (s.done) return;
    let speed = s.top * 0.94;
    if (s.slow > 0) {
      s.slow -= dt;
      speed *= 0.5;
    }
    const n = route.pts.length;
    let [tx, ty] = this.wpAt(s, route, s.wp);
    if (s.wp >= n) {
      // Past the last point: keep going the same way.
      const [ax, ay] = n > 1 ? this.wpAt(s, route, n - 2) : [s.sx, s.sy];
      const [bx, by] = this.wpAt(s, route, n - 1);
      const m = Math.hypot(bx - ax, by - ay) || 1;
      tx = s.x + ((bx - ax) / m) * 10;
      ty = s.y + ((by - ay) / m) * 10;
    }
    const d = dist(s.x, s.y, tx, ty);
    const step = speed * dt;
    if (d <= step + 0.05 && s.wp < n) {
      s.x = tx;
      s.y = ty;
      s.wp++;
      if (s.wp >= n && route.end === "sit") s.done = true;
      else s.slow = clamp(0.28 - (A(s.p, "rte", 65) - 60) * 0.006, 0.04, 0.3);
      return;
    }
    s.x = clamp(s.x + ((tx - s.x) / d) * step, 2, FIELD_W - 2);
    s.y += ((ty - s.y) / d) * step;
  }

  /** Where a receiver will be `T` seconds from now if he keeps running his route. */
  future(e: Ent, T: number): [number, number] {
    const route = this.routeOf(e);
    if (!route || this.phase === "pre") return [e.x, e.y];
    const s = { x: e.x, y: e.y, sx: e.sx, sy: e.sy, wp: e.wp, slow: e.slow, done: e.done, top: e.top, p: e.p };
    for (let t = 0; t < T; t += 0.05) this.runRoute(s, route, 0.05);
    return [s.x, s.y];
  }

  private go(e: Ent, tx: number, ty: number, speed: number, dt: number) {
    const d = dist(e.x, e.y, tx, ty);
    let wx = 0;
    let wy = 0;
    if (d > 0.05) {
      const sp = Math.min(speed, d / dt);
      wx = ((tx - e.x) / d) * sp;
      wy = ((ty - e.y) / d) * sp;
    }
    const dvx = wx - e.vx;
    const dvy = wy - e.vy;
    const m = Math.hypot(dvx, dvy);
    const lim = e.accel * dt;
    if (m > lim) {
      e.vx += (dvx / m) * lim;
      e.vy += (dvy / m) * lim;
    } else {
      e.vx = wx;
      e.vy = wy;
    }
    e.x = clamp(e.x + e.vx * dt, 0.3, FIELD_W - 0.3);
    e.y += e.vy * dt;
    if (Math.hypot(e.vx, e.vy) > 0.6) e.dir = Math.atan2(e.vx, e.vy);
  }

  private nearestDef(x: number, y: number, skipRush = true): { e: Ent | null; d: number } {
    let best: Ent | null = null;
    let bd = 99;
    for (const e of this.ents) {
      if (e.side !== "d" || (skipRush && e.pose === "rush") || e.stun > 0) continue;
      const d = dist(e.x, e.y, x, y);
      if (d < bd) [best, bd] = [e, d];
    }
    return { e: best, d: bd };
  }

  private finish(r: PlayResult) {
    if (this.result) return;
    this.result = r;
    this.phase = "done";
    this.ball.air = null;
    this.events.push(r.td ? "td" : r.kind);
  }

  // ------------------------------------------------ the step

  step(dt = DT) {
    if (this.phase === "pre" || this.phase === "done") return;
    this.t += dt;
    const qb = this.qb;
    // Position history for man coverage (defenders chase where the receiver was a moment ago).
    this.hist.push({ t: this.t, pos: Object.fromEntries(this.targets.map((r) => [r.id, [r.x, r.y] as [number, number]])) });
    if (this.hist.length > 60) this.hist.shift();

    // --- offense
    for (const e of this.ents) {
      if (e.side !== "o") continue;
      if (e.role.startsWith("OL")) {
        const r = e.mark ? this.byId.get(e.mark) : undefined;
        if (r && !r.free && this.phase !== "run") {
          // Stay between the rusher and the quarterback.
          const d = dist(r.x, r.y, qb.x, qb.y) || 1;
          this.go(e, r.x + ((qb.x - r.x) / d) * 0.9, r.y + ((qb.y - r.y) / d) * 0.9, e.top * 0.8, dt);
          e.pose = "block";
          e.dir = Math.atan2(r.x - e.x, r.y - e.y);
        } else this.go(e, e.x, e.y, 0, dt);
        continue;
      }
      if (e === qb) {
        if (this.phase === "live") {
          const sp = e.top * 0.72;
          const tx = clamp(e.x + this.qbMove[0] * 3, 3, FIELD_W - 3);
          const ty = clamp(e.y + this.qbMove[1] * 3, -12, -1);
          const still = Math.hypot(this.qbMove[0], this.qbMove[1]) < 0.1;
          // No input: settle at the top of the drop.
          if (still && this.t < 0.9) this.go(e, e.sx, -6.5, sp * 0.7, dt);
          else this.go(e, tx, ty, still ? 0 : sp, dt);
          e.pose = "drop";
          e.dir = 0;
          this.ball.x = e.x;
          this.ball.y = e.y;
        } else this.go(e, e.x, e.y, 0, dt);
        continue;
      }
      // Receivers.
      const air = this.ball.air;
      if (this.phase === "run" && this.ball.held === e.id) continue; // moved below
      if (air && air.to === e.id) {
        // The ball's in the air for him: go get it.
        this.go(e, air.x1, air.y1, e.top, dt);
        e.pose = "run";
        continue;
      }
      if (this.phase === "run") {
        // Teammates jog upfield (blocking downfield arrives with the run game).
        this.go(e, e.x, e.y + 5, e.top * 0.5, dt);
        continue;
      }
      const route = this.routeOf(e);
      if (route) {
        const px = e.x;
        const py = e.y;
        this.runRoute(e, route, dt);
        e.vx = (e.x - px) / dt;
        e.vy = (e.y - py) / dt;
        if (Math.hypot(e.vx, e.vy) > 0.6) e.dir = Math.atan2(e.vx, e.vy);
        else if (e.done) e.dir = Math.atan2(qb.x - e.x, qb.y - e.y);
        e.pose = e.done ? "set" : "run";
      }
    }

    // --- defense
    const carrier = this.phase === "run" && this.ball.held ? this.byId.get(this.ball.held) : undefined;
    for (const e of this.ents) {
      if (e.side !== "d") continue;
      if (e.stun > 0) {
        e.stun -= dt;
        e.pose = "down";
        continue;
      }
      if (carrier) {
        // Pursue: aim a little ahead of him.
        const lead = clamp(dist(e.x, e.y, carrier.x, carrier.y) / 9, 0, 0.6);
        this.go(e, carrier.x + carrier.vx * lead, carrier.y + carrier.vy * lead, e.top * (1 + (A(e.p, "pur", 70) - 70) * 0.003), dt);
        e.pose = "run";
        continue;
      }
      if (e.pose === "rush") {
        const b = e.mark ? this.byId.get(e.mark) : undefined;
        if (!e.free && this.t >= (e.winAt ?? 3)) {
          e.free = true;
          this.events.push("free");
        }
        if (e.free || !b) this.go(e, qb.x, qb.y, e.top * 0.92, dt);
        else {
          const engaged = dist(e.x, e.y, b.x, b.y) < 1.3;
          // Engaged: the pocket slowly collapses.
          this.go(e, qb.x, qb.y, engaged ? 0.55 : e.top * 0.8, dt);
        }
        continue;
      }
      const air = this.ball.air;
      if (air) {
        // Break on the ball after reacting — only defenders close enough to matter.
        e.react -= dt;
        const near = dist(e.x, e.y, air.x1, air.y1) < 14;
        if (e.react <= 0 && near) {
          this.go(e, air.x1, air.y1, e.top * 0.92, dt);
          e.pose = "run";
          continue;
        }
      }
      if (e.man) {
        const r = this.byId.get(e.man);
        if (r) {
          // Trail where he was a beat ago; better route runners gain a bigger beat.
          const delay = clamp(0.11 + (A(r.p, "rte", 65) - A(e.p, "man", 65)) * 0.005 + (this.o.ease ?? 0) * 0.05, 0.03, 0.32);
          const h = this.hist.find((x) => x.t >= this.t - delay)?.pos[r.id] ?? [r.x, r.y];
          // Off coverage keeps a cushion until the receiver eats it up; deep down the field he plays over the top.
          const cushion = clamp(e.y - r.y, 0, 6) > 1.5 && r.y < 9 ? 1.2 : r.y > 12 ? 1.3 : 0.3;
          this.go(e, h[0], h[1] + cushion, e.top, dt);
          e.pose = "cover";
        }
        continue;
      }
      const z = this.o.look === "zone" || this.o.look === "deep" ? ZONES[this.o.look][e.role] : undefined;
      if (z) {
        let [zx, zy] = [z[0], z[1]];
        const mine = this.targets.filter((r) => Math.abs(r.x - zx) < (z[2] ? 8 : 6.5) && (z[2] ? r.y > 6 : r.y < 11 && r.y > -1));
        if (z[2]) {
          // Deep zone: stay over the top of the deepest man in the area.
          const deepest = mine.sort((a, b) => b.y - a.y)[0];
          if (deepest) {
            zy = Math.max(zy, deepest.y + 2.2 - (A(e.p, "zon", 65) - 70) * 0.02);
            zx = zx * 0.45 + deepest.x * 0.55;
          } else zy = Math.max(zy, this.t * 2 + 11);
        } else {
          const close = mine.sort((a, b) => dist(a.x, a.y, zx, zy) - dist(b.x, b.y, zx, zy))[0];
          if (close) {
            zx = zx * 0.5 + close.x * 0.5;
            zy = zy * 0.5 + (close.y + 1) * 0.5;
          }
        }
        this.go(e, zx, zy, e.top * 0.82, dt);
        e.pose = "cover";
        continue;
      }
      // Man-look safeties: S1 plays deep middle over the deepest route; a spare S2 robs the middle.
      const deepest = [...this.targets].sort((a, b) => b.y - a.y)[0];
      if (e.role === "S1" && deepest) this.go(e, MID * 0.6 + deepest.x * 0.4, Math.max(13, deepest.y + 3), e.top * 0.9, dt);
      else this.go(e, MID, 8, e.top * 0.6, dt);
      e.pose = "cover";
    }

    // --- pressure and sacks
    if (this.phase === "live") {
      let p = 0;
      for (const e of this.ents) {
        if (e.side !== "d" || e.pose !== "rush") continue;
        const d = dist(e.x, e.y, qb.x, qb.y);
        p = Math.max(p, e.free ? clamp(1 - (d - 0.9) / 5, 0, 1) : clamp(0.6 - (d - 1.5) / 4, 0, 0.6));
        if (d < 0.95) {
          const loss = Math.round(-qb.y);
          e.pose = "run";
          qb.pose = "down";
          return this.finish({ kind: "sack", yards: -Math.max(1, loss), air: 0, by: e.id, td: false, note: `Sacked by ${e.p.n}` });
        }
      }
      this.pressure = p;
      // Open/covered rings, as well as this quarterback sees them.
      if (this.t >= this.ringAt) {
        const awr = A(qb.p, "awr", 70);
        this.ringAt = this.t + clamp(0.08 + (95 - awr) * 0.011, 0.08, 0.45);
        for (const r of this.targets) {
          // Separation now, and whether a defender is sitting where he's headed.
          const [fx, fy] = this.future(r, 0.35);
          const sep = Math.min(this.nearestDef(r.x, r.y).d * 1.15, this.nearestDef(fx, fy).d + 0.8);
          let ring: Ring = sep > 3.1 ? 2 : sep > 1.7 ? 1 : 0;
          if (this.o.rng.next() < clamp((88 - awr) * 0.007, 0, 0.2)) ring = clamp(ring + (this.o.rng.next() < 0.5 ? 1 : -1), 0, 2) as Ring;
          this.rings[r.id] = ring;
        }
      }
      if (this.t > 9) return this.finish({ kind: "away", yards: 0, air: 0, td: false, note: "Nobody open: thrown away" });
    }

    // --- the ball in the air
    const air = this.ball.air;
    if (air) {
      air.t += dt;
      const u = clamp(air.t / air.dur, 0, 1);
      this.ball.x = air.x0 + (air.x1 - air.x0) * u;
      this.ball.y = air.y0 + (air.y1 - air.y0) * u;
      this.ball.z = Math.sin(u * Math.PI) * air.peak;
      // A defender standing in a low ball's path gets a hand on it.
      if (u > 0.18 && u < 0.88 && this.ball.z < 1.7) {
        for (const e of this.ents) {
          if (e.side !== "d" || e.stun > 0 || e.pose === "rush") continue;
          if (dist(e.x, e.y, this.ball.x, this.ball.y) < 0.6) {
            const pick = this.o.rng.next() < clamp(0.08 + (A(e.p, "bsk", 62) - 70) * 0.006, 0.02, 0.3);
            const tgt = this.byId.get(air.to);
            if (pick) return this.finish({ kind: "int", yards: 0, air: Math.round(air.y1), target: air.to, by: e.id, td: false, note: `Intercepted by ${e.p.n}` });
            return this.finish({ kind: "inc", yards: 0, air: Math.round(air.y1), target: air.to, by: e.id, td: false, note: `Batted down by ${e.p.n}${tgt ? "" : ""}` });
          }
        }
      }
      if (u >= 1) return this.arrive();
    }

    // --- after the catch
    if (carrier) {
      this.runT += dt;
      // Gathering after the catch, then up to speed; a ball in his hands costs a little top speed.
      const sp = carrier.top * 0.93 * clamp(0.55 + this.runT * 0.9, 0.55, 1);
      // Upfield, with the user's steering; hug the sideline rather than step out by accident.
      this.go(carrier, clamp(carrier.x + this.steer * 6, 1, FIELD_W - 1), carrier.y + 6, sp, dt);
      carrier.pose = "run";
      this.ball.x = carrier.x;
      this.ball.y = carrier.y;
      this.ball.z = 0;
      const gain = () => Math.round(carrier.y);
      if (this.o.los + carrier.y >= 100) return this.finish({ kind: "pass", yards: 100 - this.o.los, air: Math.round(this.catchY), target: carrier.id, td: true, note: "Touchdown" });
      if (carrier.x <= 0.6 || carrier.x >= FIELD_W - 0.6) return this.finish({ kind: "pass", yards: gain(), air: Math.round(this.catchY), target: carrier.id, td: false, note: "Out of bounds" });
      for (const e of this.ents) {
        if (e.side !== "d" || e.stun > 0) continue;
        if (dist(e.x, e.y, carrier.x, carrier.y) < 0.95) {
          const elude = Math.max(A(carrier.p, "elu", 60), A(carrier.p, "pow", 60), A(carrier.p, "yac", 60));
          const slowed = 1 - clamp(Math.hypot(carrier.vx, carrier.vy) / carrier.top, 0, 1);
          const ok = this.o.rng.next() < clamp(0.8 + slowed * 0.17 + (A(e.p, "tak", 68) - 72) * 0.008 - (elude - 72) * 0.007, 0.35, 0.97);
          if (ok) {
            carrier.pose = "down";
            return this.finish({ kind: "pass", yards: gain(), air: Math.round(this.catchY), target: carrier.id, by: e.id, td: false, note: `Tackled by ${e.p.n}` });
          }
          e.stun = 0.9;
          carrier.vx *= 0.7;
          carrier.vy *= 0.7;
          this.events.push("broken");
        }
      }
    }
  }

  /** The ball gets there: catch, breakup or interception. */
  private arrive() {
    const air = this.ball.air;
    if (!air) return;
    const r = this.byId.get(air.to) as Ent;
    const { rng } = this.o;
    const ease = this.o.ease ?? 0;
    const dR = dist(r.x, r.y, air.x1, air.y1);
    const nd = this.nearestDef(air.x1, air.y1);
    const d = nd.e;
    const dD = nd.d;
    this.ball.z = 0;
    const airYds = Math.round(air.y1);
    const base = { yards: 0, air: airYds, target: r.id, td: false };
    if (dR > 2.3) {
      if (d && dD < 1.1 && rng.next() < clamp(0.16 + (A(d.p, "bsk", 62) - 70) * 0.008, 0.05, 0.45)) return this.finish({ ...base, kind: "int", by: d.id, note: `Intercepted by ${d.p.n}` });
      return this.finish({ ...base, kind: "inc", note: air.y1 > r.y + 1 ? "Overthrown" : "Off target" });
    }
    let p = 0.965 + (A(r.p, "cth", 70) - 80) * 0.005 - Math.max(0, dR - 0.5) * 0.09 - Math.max(0, air.y1 - 14) * 0.013 + ease * 0.03;
    if (d && dD < 1.7) {
      const cov = (A(d.p, "man", 65) + A(d.p, "zon", 65)) / 2;
      p -= (1.7 - dD) * 0.27 + (air.y1 > 18 ? 0.1 : 0) + (cov - 75) * 0.006 - (A(r.p, "cit", 68) - 75) * 0.006;
      // The defender got there first.
      if (dD < dR - 0.35 && rng.next() < clamp(0.07 + (A(d.p, "bsk", 62) - 70) * 0.005 - ease * 0.03, 0.02, 0.25)) return this.finish({ ...base, kind: "int", by: d.id, note: `Intercepted by ${d.p.n}` });
    }
    if (rng.next() >= clamp(p, 0.03, 0.985)) {
      if (d && dD < 1.7) return this.finish({ ...base, kind: "inc", by: d.id, note: `Broken up by ${d.p.n}` });
      return this.finish({ ...base, kind: "inc", note: "Dropped" });
    }
    // Caught.
    r.x = r.x * 0.4 + air.x1 * 0.6;
    r.y = r.y * 0.4 + air.y1 * 0.6;
    this.catchY = r.y;
    this.ball.air = null;
    this.ball.held = r.id;
    this.phase = "run";
    r.pose = "catch";
    // Securing the catch costs a step (more when it was contested or he had to reach).
    const keep = clamp(0.62 - (d && dD < 1.7 ? 0.25 : 0) - dR * 0.08 + (A(r.p, "yac", 65) - 70) * 0.004, 0.2, 0.8);
    r.vx *= keep;
    r.vy *= keep;
    this.runT = 0;
    this.events.push("catch");
    if (this.o.los + r.y >= 100) return this.finish({ kind: "pass", yards: 100 - this.o.los, air: airYds, target: r.id, td: true, note: "Touchdown" });
  }

  /** The route's remaining path from where he is now (for drawing before the snap). */
  routePath(e: Ent): [number, number][] {
    const route = this.routeOf(e);
    if (!route) return [];
    const out: [number, number][] = [[e.sx, e.sy]];
    route.pts.forEach((_, i) => out.push(this.wpAt(e, route, i)));
    if (route.end === "go" && out.length >= 2) {
      const [ax, ay] = out[out.length - 2] as [number, number];
      const [bx, by] = out[out.length - 1] as [number, number];
      const m = Math.hypot(bx - ax, by - ay) || 1;
      out.push([clamp(bx + ((bx - ax) / m) * 3, 1, FIELD_W - 1), by + ((by - ay) / m) * 3]);
    }
    return out;
  }
}

/**
 * A scripted "average thumb" for tests and balance runs. It reads one receiver
 * at a time (first read, then across the field, about half a second each),
 * throws when the one it's looking at is open, settles for a contested throw
 * late, and throws it away when the rush gets home.
 */
export function botStep(sim: PlaySim) {
  if (sim.phase !== "live" || sim.t < 1.5) return;
  const order = [...sim.targets].sort((a, b) => (a.role === sim.o.play.read ? -1 : b.role === sim.o.play.read ? 1 : 0));
  const look = order[Math.floor((sim.t - 1.5) / 0.55) % order.length];
  if (!look) return;
  const ring = sim.rings[look.id];
  const hot = sim.pressure > 0.7;
  if (ring === 2 || (ring === 1 && (sim.t > 3.4 || hot))) {
    const d = look.y;
    sim.throwTo(look.id, d > 16 ? 0.5 : d > 8 ? 0.25 : 0.05);
  } else if (sim.t > 5.5) sim.throwAway();
}

/** Run a whole down with the bot (no drawing). */
export function runBot(o: PlayOptions): PlayResult {
  const sim = new PlaySim(o);
  sim.snap();
  for (let i = 0; i < 60 * 14 && !sim.result; i++) {
    botStep(sim);
    sim.step();
  }
  return sim.result ?? { kind: "away", yards: 0, air: 0, td: false, note: "" };
}
