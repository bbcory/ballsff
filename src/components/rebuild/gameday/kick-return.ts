/**
 * The receiving side of a watched punt or kickoff (KICKING-BUILD.md, piece D): the man back gets under it, catches it, waves for a fair
 * catch or lets it go, and makes one cut; the cover runs down in lanes and pulls up round him; his blockers get in their way. Nobody
 * runs through anybody. Pure movement of the stand-ins: nothing is decided here (how far he got is the game's own), nothing is drawn.
 */
import { coverStep } from "./kick-cover";

export interface Man { id: string; side: string; x: number; y: number; vx: number; vy: number; dir: number; pose: string }

export interface ReturnKick {
  kind: "punt" | "ko";
  /** He waved for it: caught, and nobody touches him. */
  fair: boolean;
  /** Into the end zone: he leaves it. */
  touchback: boolean;
  /** All the way back: nobody gets to him. */
  td: boolean;
}

export interface ReturnAt {
  /** How far along its flight the ball is, 0 to 1. */
  k: number;
  /** Seconds since it came down. */
  late: number;
  /** Seconds since it left the foot. */
  gone: number;
  /** How long it flies. */
  air: number;
  dt: number;
  /** Seconds of running back that are shown, and yards a second of them. */
  runs: number;
  pace: number;
}

/** Two men are never nearer than this (yards, middle to middle). */
export const ROOM = 1.15;
/** How far round a fair catch, or a ball left alone, the cover pulls up. */
export const HALO = 3;
/** How far to the side of where a run back ends his blockers get (yards). */
export const ASIDE = 3.5;
/** A yard in from either sideline. */
const [LEFT, RIGHT] = [1, 39];
const smooth = (u: number) => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };

export interface Plan {
  /** Where the man back started, and each man's lane (his own x as he lined up). */
  from: [number, number];
  lane: Record<string, number>;
  /** The side he cuts to (-1 or 1), 0 until he has looked. */
  cut: number;
  /** The cover man each blocker has taken. */
  his: Record<string, string>;
  /** The two cover men who reach him at the end. */
  last: string[];
}

export const BACK_ID = "R";
/** Seconds he stays put with it before he goes: the catch is made with his feet set, and one who ran through it slid. */
export const SET = 0.4;

/** What the man back has been told to do already, so each is begun once. */
export interface Told { wave?: boolean; take?: boolean; away?: boolean; cut?: boolean; /** Seconds since the kick when he last began to track it. */ track?: number }
/** The made move he begins now, if any (nfl-kicks and the jukes). `left`: seconds until it comes down; `fast`: yards a second he is going. */
export function cue(told: Told, kick: ReturnKick, plan: Plan, at: { left: number; k: number; late: number; gone: number; fast: number }): { move: string; secs?: number } | null {
  if (at.gone <= 0) return null;
  if (at.left > 0) {
    // (One he leaves alone: stay away from it, just before it lands.)
    if (kick.touchback) {
      if (!told.away && at.left <= 0.6) return (told.away = true), { move: "ptAway", secs: 0.9 };
    } else if (!told.take && at.left <= 0.33) return (told.take = true), { move: "ptCatch", secs: 0.87 };
    else if (kick.fair && !told.wave && at.k > 0.35) return (told.wave = true), { move: "fcWave", secs: 0.9 };
    // (Under it and looking up, for as long as nothing else is wanted of him: the wave is left to finish.)
    if (!told.take && !told.away && at.left > 0.6 && at.k > 0.02 && at.fast < 3 && at.gone - (told.track ?? -9) >= (told.wave ? 2.4 : 1.33)) return (told.track = at.gone), { move: "ptTrack" };
    return null;
  }
  // (His one cut. He runs back toward the kicker, so a step to +x is a step to his left.)
  if (!told.cut && !kick.fair && !kick.touchback && plan.cut && at.late > 0.25) return (told.cut = true), { move: plan.cut > 0 ? "juke1L" : "juke1R", secs: 0.55 };
  return null;
}
/** The men who run down on him: everybody on the kicking side but the kicker and the holder (who stay back). */
const covers = (m: Man) => m.side === "o" && m.id !== "K" && m.id !== "H";
const walls = (m: Man) => m.side === "d" && m.id !== BACK_ID;

export function planReturn(men: readonly Man[]): Plan {
  const back = men.find((m) => m.id === BACK_ID)!;
  return { from: [back.x, back.y], lane: Object.fromEntries(men.map((m) => [m.id, m.x])), cut: 0, his: {}, last: [] };
}

/** Moves a man toward a place at no more than `v` yards a second. */
function toward(m: Man, x: number, y: number, v: number, dt: number) {
  const dx = x - m.x, dy = y - m.y, far = Math.hypot(dx, dy), step = Math.min(far, v * dt);
  if (far < 0.05 || dt <= 0) return;
  m.x += (dx / far) * step;
  m.y += (dy / far) * step;
}

/** One instant. `end` is where the ball comes down. */
export function returnStep(men: Man[], plan: Plan, kick: ReturnKick, end: { x: number; y: number }, at: ReturnAt): void {
  const back = men.find((m) => m.id === BACK_ID);
  if (!back) return;
  const was = men.map((m) => [m.x, m.y] as const);
  const cover = (late: number) => coverStep(men, plan, kick, end, { gone: at.gone, air: at.air, late, dt: at.dt, runs: at.runs, pace: at.pace, stands: SET });
  if (at.gone <= 0) {
    // (On a punt the two outside men leave with the snap.)
    cover(0);
    part(men, back);
    men.forEach((m, i) => {
      const [x0, y0] = was[i]!;
      if (at.dt <= 0 || (m.x === x0 && m.y === y0)) return;
      (m.vx = (m.x - x0) / at.dt), (m.vy = (m.y - y0) / at.dt), (m.dir = Math.atan2(m.vx, m.vy)), (m.pose = "run");
    });
    return;
  }
  const caught = at.k >= 1 && !kick.touchback;
  const running = caught && !kick.fair && at.late > SET && at.late < at.runs + SET;

  // ── the man back ──
  if (at.k < 1) {
    // Under it early, and waiting: a man who is still running when it arrives drops it. Into the end zone he steps aside.
    const under = smooth(at.k / 0.75), aside = kick.touchback ? 3.5 : 0;
    back.x = plan.from[0] + (end.x + aside - plan.from[0]) * under;
    back.y = plan.from[1] + (end.y - plan.from[1]) * under;
  } else if (caught && !kick.fair) {
    // Straight ahead a moment, then one cut to the side with more room, and on. (Back is toward the kicker: y falls.)
    const late = Math.max(0, Math.min(at.late - SET, at.runs));
    if (!plan.cut && late > 0.25) {
      const near = men.filter((m) => covers(m) && Math.abs(m.y - back.y) < 14);
      const room = (side: number) => Math.min(40, ...near.map((m) => Math.hypot(m.x - (back.x + side * 5), m.y - (back.y - 3))));
      plan.cut = end.x + 6 > RIGHT ? -1 : end.x - 6 < LEFT ? 1 : room(1) >= room(-1) ? 1 : -1;
    }
    back.x = end.x + plan.cut * 5 * smooth((late - 0.25) / 0.5);
    back.y = end.y - late * at.pace;
  }

  // ── the cover (kick-cover.ts) ──
  // (On a kickoff as it is played now, nobody moves until it comes down.)
  const goes = kick.kind === "ko" ? at.late > 0 : at.gone > 0.3;
  cover(at.late);

  // ── his blockers: each takes the nearest of theirs that nobody has, and stands in his road ──
  // (One standing close in front of or behind the place the run ends hides the tackle: from his cut on, he works out to the side of it.)
  const stop = caught && !kick.fair && !kick.td && plan.cut ? { x: end.x + plan.cut * 5, y: end.y - at.runs * at.pace } : null;
  if (goes) for (const m of men) {
    if (!walls(m)) continue;
    if (stop && Math.abs(m.y - stop.y) < 6 && Math.abs(m.x - stop.x) < ASIDE) {
      // (The other way if there is no room on his side of it.)
      const side = Math.sign(m.x - stop.x) || 1, out = stop.x + side * ASIDE;
      toward(m, out < LEFT || out > RIGHT ? stop.x - side * ASIDE : out, m.y, 5.5, at.dt);
      continue;
    }
    if (!plan.his[m.id]) {
      const taken = new Set(Object.values(plan.his));
      const free = men.filter((c) => covers(c) && !taken.has(c.id)).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
      if (free) plan.his[m.id] = free.id;
    }
    const his = men.find((c) => c.id === plan.his[m.id]);
    if (!his) continue;
    const dx = back.x - his.x, dy = back.y - his.y, far = Math.hypot(dx, dy) || 1;
    if (Math.hypot(m.x - back.x, m.y - back.y) > 2) toward(m, his.x + (dx / far) * 1.25, his.y + (dy / far) * 1.25, 5.5, at.dt);
  }

  part(men, back);

  // ── how each of them looks ──
  men.forEach((m, i) => {
    if (m.id === "K" || m.id === "H") return;
    const [x0, y0] = was[i]!;
    if (at.dt > 0) (m.vx = (m.x - x0) / at.dt), (m.vy = (m.y - y0) / at.dt);
    const fast = Math.hypot(m.vx, m.vy);
    if (m.id === BACK_ID) {
      // (Looking up at it until it arrives: facing where it comes from.)
      m.dir = running ? Math.atan2(m.vx, m.vy) : Math.PI;
      m.pose = !kick.touchback && at.k > 0.88 && at.late < SET ? "catch" : fast > 0.6 ? "run" : "set";
      return;
    }
    const other = walls(m) ? men.find((c) => c.id === plan.his[m.id]) : undefined;
    const blocking = !!other && Math.hypot(other.x - m.x, other.y - m.y) < 1.7;
    if (fast > 0.6) m.dir = Math.atan2(m.vx, m.vy);
    else m.dir = Math.atan2((blocking ? other!.x : back.x) - m.x, (blocking ? other!.y : back.y) - m.y);
    m.pose = blocking ? "block" : fast > 0.6 ? "run" : "set";
  });
}

/** Nobody through anybody: any two nearer than ROOM are eased apart. The man back holds his line; the others give. */
function part(men: Man[], back: Man) {
  for (let pass = 0; pass < 8; pass++) {
    let moved = false;
    for (let i = 0; i < men.length; i++)
      for (let j = i + 1; j < men.length; j++) {
        const a = men[i]!, b = men[j]!;
        const dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy);
        if (far >= ROOM) continue;
        moved = true;
        const [ux, uy] = far > 1e-6 ? [dx / far, dy / far] : [1, 0];
        const push = ROOM - far + 0.001, share = a === back ? 0 : b === back ? 1 : 0.5;
        a.x -= ux * push * share;
        a.y -= uy * push * share;
        b.x += ux * push * (1 - share);
        b.y += uy * push * (1 - share);
      }
    if (!moved) return;
  }
}
