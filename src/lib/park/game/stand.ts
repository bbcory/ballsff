/**
 * Park · one on one, how the computer's man guards (`ParkRules.run`). There is nobody behind him, so he can't have both: up on you he takes the
 * jumper away and leaves the way past him, a step and a half off he takes that away and leaves the jumper. Which of the two it is shows in
 * where he stands, and it is no dice: what has just gone in against him is what he takes away next. Pure.
 */
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import type { Ent, HoopSim } from "@/lib/rebuild/nba/play/sim";

export const STAND = {
  /** Feet between them: up on him, and off him. */
  close: 2.7,
  off: 7,
  /** Only out here: nearer the rim he guards as always. */
  from: 13,
  /** Shading one side: this far over (feet). */
  shade: 2.6,
  /** A dunk is only for a man who has left him standing: from this near, and he is down, frozen for so many steps yet, or this far away. */
  dunk: { from: 8.5, stun: 5, gone: 5 },
} as const;

/** Has he been left standing, so that it is a dunk? */
export function leftStanding(sim: HoopSim, e: Ent): boolean {
  if (rimDist(e.x, e.y) > STAND.dunk.from) return false;
  return sim.ents.every((d) => d.side === e.side || !!d.down || d.stun > STAND.dunk.stun || Math.hypot(d.x - e.x, d.y - e.y) > STAND.dunk.gone);
}

/** How far off him this team's man stands, before it is live as well as after: one can see it first. (A person's man: as always.) */
export const gapOf = (sim: HoopSim, d: Ent): number => (sim.park!.rules.run && !sim.park!.people.has(d.i) ? (standsOff(sim, d.team) ? STAND.off : STAND.close) : 3);

/** After the defense has its spots: where the man on the ball stands. */
export function stands(sim: HoopSim, h: Ent, d: Ent) {
  const r = rimDist(h.x, h.y);
  if (r < STAND.from || d.stun > 0 || h.act !== "idle") return;
  const want = gapOf(sim, d);
  const [ux, uy] = [(CT.rimX - h.x) / r, (CT.rimY - h.y) / r];
  // (He keeps what the game gave him to the side, which is him sliding along; only how far off he is changes.)
  const deep = (d.tx - h.x) * ux + (d.ty - h.y) * uy;
  d.tx += ux * (want - deep);
  d.ty += uy * (want - deep);
}

// ── the one thing he does ──────────────────────────────────────────────────

/**
 * Each man has one thing he always does, so that it can be found out and used. It is a rule, not a chance: he does it every time.
 * Guarding: he stands off, or up on you; he shades one side; he goes up at every fake; he keeps reaching.
 * With the ball: he goes to one side; he never drives; he never shoots from out there; he always stops for the short one; he shows it once
 * before he shoots; he shoots as soon as he may; he holds it till the clock is low.
 * Left and right are as the screen shows them, with the rim at the top.
 */
export type Habit = "back" | "up" | "shadesLeft" | "shadesRight" | "jumps" | "reaches" | "left" | "right" | "shoots" | "rim" | "pulls" | "fakes" | "quick" | "waits";
export const GUARDS: readonly Habit[] = ["back", "up", "shadesLeft", "shadesRight", "jumps", "reaches"];
export const HABIT = {
  /** `reaches`: steps from one to the next, and how long he leans after one that got nothing. */
  reach: [46, 17],
  arm: 5.6,
  /** `fakes`: steps after it is live that he shows it, wherever he is; what he does then is open. */
  show: 24,
  /** `pulls`: feet from the rim. `waits`: seconds left when he goes. `quick`, `shoots`: steps after it is live again. */
  pull: [10, 16],
  wait: 7,
  /** `left`, `right`: steps after it is live before he goes. */
  hand: 54,
  /** And until then he takes no jump shot from out there: he is going to his side. */
  goesBy: 240,
  quick: 14,
  aim: 75,
  /** Stopped: this near (feet), this far over to his side (feet), or left alone by this much out there (feet); and how long it holds him (steps). */
  stop: [4.2, 1.3, 6],
  held: 70,
  /** He has to be going at least this fast to be stopped, or to wrong-foot a man who shades (feet a second); and how long that one is left (steps). */
  goes: 5,
  wrong: 20,
  /** Left alone is for this long at least (steps): not just on his way back from a basket. */
  sagged: 30,
  /** Right up on him: nearer than the game's own feet stand (feet). What is left of a shot taken like that. */
  crowd: 3,
  left: 0.55,
} as const;

/** To his left (−1) or right (1), across the way to the rim, as the screen shows it. */
function across(h: Ent, s: number): [number, number] {
  const r = rimDist(h.x, h.y) || 1;
  const [x, y] = [-(CT.rimY - h.y) / r, (CT.rimX - h.x) / r];
  return x * s >= 0 ? [x, y] : [-x, -y];
}
/** How far to one side he shades: −1 he stands on the left (and leaves the right), 1 the other way, 0 neither. */
const shades = (k: Habit | null) => (k === "shadesLeft" ? -1 : k === "shadesRight" ? 1 : 0);
/** Is he up on him or off him: what he always does, else what went in last. */
export const standsOff = (sim: HoopSim, team: 0 | 1): boolean => {
  const k = habitOf(sim, team);
  return k === "back" ? true : k === "up" || k === "jumps" || k === "reaches" || shades(k) !== 0 ? false : sim.park!.off[team];
};
export const habitOf = (sim: HoopSim, team: 0 | 1): Habit | null => (team === 1 ? (sim.park!.rules.habit ?? null) : null);

/** What his habit adds once he has his spot: shading a side, going up at a fake, reaching. */
export function guards(sim: HoopSim, h: Ent, d: Ent) {
  if (sim.park!.since <= 1) sim.park!.stops = 0;
  const k = habitOf(sim, d.team);
  if (!k || d.stun > 0 || d.down) return;
  const side = shades(k);
  if (side && h.act === "idle" && rimDist(h.x, h.y) > 9) {
    const [x, y] = across(h, side);
    d.tx += x * STAND.shade;
    d.ty += y * STAND.shade;
    // Gone the way he leaves open: he is on the wrong foot, once each time.
    const p = sim.park!;
    if (p.stops === 0 && h.vx * -x + h.vy * -y > HABIT.goes && (h.vx * (CT.rimX - h.x) + h.vy * (CT.rimY - h.y)) / rimDist(h.x, h.y) > 2 && Math.hypot(d.x - h.x, d.y - h.y) < 5) {
      p.stops = 1;
      d.stun = HABIT.wrong;
    }
  }
  const near = Math.hypot(d.x - h.x, d.y - h.y);
  // (Only the man who keeps reaching reaches at all: it is his one thing, not everybody's.)
  if (k !== "reaches") d.cd = Math.max(d.cd, 20);
  // (He is off the floor before the ball is, whether it comes or not.)
  if (k === "jumps" && h.shot && h.shot.kind === "jumper" && h.shot.rel < 0 && h.shot.t === 5 && d.jump === 0 && near < 7) {
    d.jump = 28;
    d.big = 1;
    d.react = -1;
  }
  if (k === "reaches" && h.act === "idle" && near < HABIT.arm && sim.n - sim.park!.reached >= HABIT.reach[0] && sim.ball.state === "held") {
    sim.park!.reached = sim.n;
    d.cd = 0;
    // (From further off than a hand gets there he goes for it all the same.)
    if (near <= 3.7) sim.doReach(d, false);
    else sim.events.push({ k: "reach", n: sim.n, e: d.i, ok: false, timed: false });
    if (sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === h.i) d.stun = Math.max(d.stun, HABIT.reach[1]);
  }
}

/** With the ball, before the game's own handler: true = he has done what he does, and that is all this step. */
export function plays(sim: HoopSim, h: Ent): boolean {
  const k = habitOf(sim, h.team);
  const p = sim.park!;
  if (!k || h.act !== "idle") return false;
  const a = sim.arc!;
  const left = sim.hurry();
  const rim = rimDist(h.x, h.y);
  if (p.since <= 1) {
    p.sagged = p.stops = 0;
    p.faked = false;
  }
  const on = sim.ents[h.man];
  if (k === "rim" && rim > 17 && on && Math.hypot(on.x - h.x, on.y - h.y) >= HABIT.stop[2]) p.sagged++;
  // (Stopped twice, he has had enough: up it goes from where he is.)
  if (p.stops >= 2 && (h.lock ?? 0) === 0) {
    a.tell = null;
    sim.gather(h, true);
    return true;
  }
  const still = () => {
    a.tell = null;
    sim.drive = 0;
    [h.tx, h.ty] = [h.x, h.y];
    return true;
  };
  if ((k === "quick" || k === "shoots") && rim > 9) {
    if (p.since >= (k === "quick" ? HABIT.quick : HABIT.aim) || left < 2) {
      a.tell = null;
      sim.gather(h, true);
      return true;
    }
    return still();
  }
  // (Shown first, every time he has it: brain.ts makes a show of it.)
  if (k === "fakes" && !p.faked && rim > 9 && left > 2) {
    if (p.since < HABIT.show) return still();
    a.tell = null;
    sim.gather(h, true);
    return true;
  }
  // (He stands up top with it for a moment before he goes: long enough to see which hand it is in.)
  if ((k === "left" || k === "right") && p.since < HABIT.hand) return still();
  if (k === "waits" && left > HABIT.wait) {
    p.waited = true;
    return still();
  }
  if (k === "pulls" && rim > HABIT.pull[0] && rim < HABIT.pull[1] && h.mv <= 0) {
    a.tell = null;
    sim.gather(h, true);
    return true;
  }
  // (Those who are going to the rim don't stand and think about it.)
  if ((k === "rim" || k === "pulls" || k === "waits" || k === "left" || k === "right") && p.since === (k === "left" || k === "right" ? HABIT.hand : 24) && k !== "waits") sim.drive = Math.max(sim.drive, sim.n + 62);
  return false;
}
/**
 * Found out: the man in front of him stands where he always goes, so he is stopped. He picks up his dribble's rhythm again after `held` steps
 * and tries the same way once more, with less on the clock. (On his side by more than a step, or, for the man who only wants the rim, somebody
 * who left him alone out there and waited for him. The game's own feet, without a thumb, never stand like that.)
 */
function stopped(sim: HoopSim, h: Ent, k: Habit): boolean {
  const d = sim.ents[h.man];
  const p = sim.park!;
  if (!d || d.stun > 0 || d.down || d.jump > 0 || (h.lock ?? 0) > 0) return false;
  // (He has to be on his way. The man who waits is stopped as he goes, or not at all.)
  const now = k === "waits" && p.waited;
  p.waited = false;
  if (!now && (sim.n >= sim.drive || k === "waits" || Math.hypot(h.vx, h.vy) < HABIT.goes)) return false;
  const r = rimDist(h.x, h.y) || 1;
  const [dx, dy] = [d.x - h.x, d.y - h.y];
  const front = (dx * (CT.rimX - h.x) + dy * (CT.rimY - h.y)) / r;
  if (front < 0.8 || Math.hypot(dx, dy) > HABIT.stop[0]) return false;
  if (k === "left" || k === "right") {
    const [x, y] = across(h, k === "left" ? -1 : 1);
    if (dx * x + dy * y < HABIT.stop[1]) return false;
  } else if (k === "waits") {
    if (Math.hypot(dx, dy) > HABIT.crowd || r < 14) return false;
  } else if (k !== "rim" || r > 15 || sim.park!.sagged < HABIT.sagged) return false;
  p.stops++;
  sim.drive = 0;
  sim.arc!.tell = null;
  h.lock = HABIT.held;
  h.mv = 0;
  h.vx *= 0.2;
  h.vy *= 0.2;
  [h.tx, h.ty] = [h.x, h.y];
  sim.events.push({ k: "wall", n: sim.n, e: h.i, by: d.i });
  return true;
}
/** A man who always takes the same shot takes it with somebody right up on him as well, and then it is a bad one: what is left of it. */
export const crowded = (sim: HoopSim, h: Ent): number => {
  const k = habitOf(sim, h.team);
  const d = sim.ents[h.man];
  // (So is the one he throws up after he has been stopped twice. The man who shades is stopped in no way: that is his own foot.)
  if (sim.park!.stops >= 2) return HABIT.left;
  return (k === "shoots" || k === "quick" || k === "pulls") && !!d && d.stun <= 0 && !d.down && Math.hypot(d.x - h.x, d.y - h.y) < HABIT.crowd ? HABIT.left : 1;
};
/** And after it: the side he goes to. */
export function sideOf(sim: HoopSim, h: Ent) {
  const k = habitOf(sim, h.team);
  if (!k || h.act !== "idle" || stopped(sim, h, k) || (k !== "left" && k !== "right")) return;
  const s = k === "left" ? -1 : 1;
  const r = rimDist(h.x, h.y) || 1;
  const [ux, uy] = [(CT.rimX - h.x) / r, (CT.rimY - h.y) / r];
  const [x, y] = across(h, s);
  const t = sim.arc!.tell;
  if (t?.k === "move" && t.e === h.i && t.n === sim.n) [t.dx, t.dy] = [x * 0.86 + ux * 0.5, y * 0.86 + uy * 0.5];
  if (sim.n < sim.drive && r > 9) {
    const d = sim.ents[h.man];
    const front = !!d && d.stun <= 0 && Math.hypot(d.x - h.x, d.y - h.y) < 6 && (d.x - h.x) * ux + (d.y - h.y) * uy > 0;
    const bend = front ? 0.95 : 0.15;
    h.tx = h.x + (ux * Math.cos(bend) + x * Math.sin(bend)) * 9;
    h.ty = h.y + (uy * Math.cos(bend) + y * Math.sin(bend)) * 9;
  }
}
/** May he take this jump shot? (`left` = seconds on the clock.) */
export const mayShoot = (sim: HoopSim, h: Ent, left: number): boolean => {
  const k = habitOf(sim, h.team);
  const rim = rimDist(h.x, h.y);
  return left < 2 || !(k === "rim" || (k === "pulls" && !(rim > HABIT.pull[0] && rim < HABIT.pull[1])) || ((k === "left" || k === "right") && rim > 20 && sim.park!.since < HABIT.goesBy));
};
