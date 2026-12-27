/**
 * What everybody does once the play is over (arcade look only): nobody stops dead. From the first step each man is on his way somewhere: to the
 * man who made it, to a hand for somebody on the grass, along with the man he has just covered, and back to his own side; and he does something
 * with his arms on the way that fits how it went. Only pictures: it goes by who they are, where they are and how the play ended, never
 * Math.random, and the next play never waits for it (stage3d.ts, `live`).
 */
export type Side = "o" | "d";
export type Tone = "glad" | "sad" | "flat";
export interface Fellow {
  id: string;
  side: Side;
  role: string;
  seed: number;
  x: number;
  y: number;
  /** On the grass (he gets up by himself, then goes home). */
  down: boolean;
}
export interface Ending {
  kind: string;
  yards: number;
  /** Yards he needed. */
  toGo: number;
  /** The side that scored. */
  td: Side | null;
  /** Who made it happen, and whom it happened to. */
  made: string | null;
  hurt: string | null;
  /** Changes from play to play, the same on both phones. */
  n: number;
}
/** One stretch of his way: where to, looking at what once there, how fast (yards a second), and what his arms do on the way and at the end of it. */
export interface Leg {
  x: number;
  y: number;
  lx: number;
  ly: number;
  pace: number;
  way?: string;
  /** Seconds into it that he starts that. */
  when?: number;
  there?: string;
  /** The man on the grass he is on his way to (stage3d.ts pulls him up, if he lies on his back). */
  help?: string;
}

/** 0 to 1, out of who he is and which play it was. */
export const roll = (seed: number, n: number) => {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(n + 0x7f4a7c15, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};
const from = (of: readonly (readonly [string, number])[], r: number) => {
  let x = r * of.reduce((a, [, w]) => a + w, 0);
  for (const [id, w] of of) if ((x -= w) <= 0) return id;
  return of[of.length - 1]![0];
};

/** How a side feels about it. */
export function toneOf(side: Side, e: Ending): Tone {
  const good = (s: Side): Tone => (s === side ? "glad" : "sad");
  if (e.td) return good(e.td);
  if (e.kind === "int" || e.kind === "fum" || e.kind === "sack") return good("d");
  if (e.kind === "inc") return e.made ? good("d") : side === "o" ? "sad" : "flat";
  if (e.yards <= 1) return good("d");
  if (e.yards >= 10 || (e.toGo > 0 && e.yards >= e.toGo)) return good("o");
  return "flat";
}

/** With his arms, walking ("" = nothing: they swing). */
const WAY: Record<Tone, readonly (readonly [string, number])[]> = {
  glad: [["gsClap", 1.3], ["clPump", 0.8], ["gsPoint", 0.6], ["gsCall", 0.4], ["", 0.7]],
  sad: [["afHang", 0.75], ["idHips", 1.1], ["frArms", 0.6], ["ctDrop2", 0.25], ["", 0.9]],
  flat: [["gsPoint", 0.7], ["idHips", 0.7], ["gsCall", 0.6], ["gsClap", 0.5], ["gsSignal", 0.3], ["", 1]],
};
const PACE: Record<Tone, readonly [number, number]> = { glad: [3, 1.4], sad: [1.9, 0.7], flat: [2.4, 1] };

/** His arms have nothing to say. */
const QUIET = { way: undefined };

/** Everybody's way from the whistle on. `home` = where he belongs once it is all over. */
export function plans(men: readonly Fellow[], end: Ending, home: (id: string) => { x: number; y: number; lx: number; ly: number }): Map<string, Leg[]> {
  const out = new Map<string, Leg[]>();
  const busy = new Set<string>();
  const doing: { x: number; y: number; id: string }[] = [];
  /** Not what somebody near him is doing. */
  const own = (m: Fellow, of: readonly (readonly [string, number])[], k: number) => {
    let id = "";
    for (let t = 0; t < 7; t++) {
      id = from(of, roll(m.seed, end.n + k + t * 101));
      if (!id || !doing.some((d) => d.id === id && Math.hypot(d.x - m.x, d.y - m.y) < 8)) break;
      if (t === 6) id = "";
    }
    if (id) doing.push({ x: m.x, y: m.y, id });
    return id || undefined;
  };
  const last = (m: Fellow, tone: Tone, more: Partial<Omit<Leg, "way">> & { way?: string | undefined } = {}): Leg => {
    const [p, by] = PACE[tone];
    const way = "way" in more ? more.way : own(m, WAY[tone], 11);
    const { way: _, ...rest } = more;
    const h = home(m.id);
    // (From a long way off he jogs: nobody walks forty yards back.)
    const far = Math.min(1, Math.max(0, (Math.hypot(h.x - m.x, h.y - m.y) - 9) / 14));
    return { ...h, pace: Math.min(5, (p + by * roll(m.seed, end.n + 5)) * (1 + 0.5 * far)), when: 0.1 + 0.8 * roll(m.seed, end.n + 7), ...rest, ...(way ? { way } : {}) };
  };
  const near = (a: Fellow, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const up = men.filter((m) => !m.down);
  const made = men.find((m) => m.id === end.made);

  // A hand for a man on the grass, from the nearest of his own.
  // (The man who had the ball first, from further off: he is the one everybody is looking at.)
  for (const d of men.filter((m) => m.down).sort((a, b) => Number(b.id === end.hurt) - Number(a.id === end.hurt))) {
    const h = up.filter((m) => m.side === d.side && (m.role !== "QB" || d.id === end.hurt) && !busy.has(m.id) && m.id !== end.made && near(m, d) < (d.id === end.hurt ? 14 : 9)).sort((a, b) => near(a, d) - near(b, d))[0];
    if (!h || [...busy].length > 5) continue;
    busy.add(h.id);
    const k = Math.max(0.01, near(h, d));
    const [ux, uy] = [(h.x - d.x) / k, (h.y - d.y) / k];
    const tone = toneOf(h.side, end);
    out.set(h.id, [{ x: d.x + ux * 1.15, y: d.y + uy * 1.15, lx: d.x, ly: d.y, pace: 3.6 + roll(h.seed, end.n) * 0.9, there: "clLowFive", help: d.id }, last(h, tone, QUIET)]);
  }
  // The man who made it: two of his own come running.
  if (made) {
    const mates = up.filter((m) => m.side === made.side && m.id !== made.id && !busy.has(m.id) && near(m, made) < 16).sort((a, b) => near(a, made) - near(b, made)).slice(0, end.td ? 4 : 2);
    mates.forEach((m, i) => {
      busy.add(m.id);
      const k = Math.max(0.01, near(m, made));
      // (Not both from the same side.)
      const a = Math.atan2(m.x - made.x, m.y - made.y) + (i ? (i % 2 ? 0.9 : -0.9) * (near(m, mates[0]!) < 2.5 ? 1 : 0.2) : 0);
      const leg: Leg = { x: made.x + Math.sin(a) * 1.5, y: made.y + Math.cos(a) * 1.5, lx: made.x, ly: made.y, pace: 3.4 + roll(m.seed, end.n) * 1.4, when: 0.15 + i * 0.25 };
      const way = own(m, [["clPump", 1], ["gsClap", 1], ["gsPoint", 0.8]], 23);
      const there = own(m, [["clPump", 1], ["gsClap", 0.8], ["clHighFive", 0.9], ["afPat", 0.9], ["clRoar", 0.5]], 29);
      if (way && k > 4) leg.way = way;
      if (there) leg.there = there;
      out.set(m.id, [leg, last(m, "glad", QUIET)]);
    });
  }
  // A receiver and the man on him, walking back together for a few yards: one has something to say, or both have.
  let pairs = 0;
  for (const m of up) {
    if (pairs > 1 || m.side !== "o" || busy.has(m.id) || !/^(WR|SLOT|TE)/.test(m.role)) continue;
    const d = up.filter((x) => x.side === "d" && !busy.has(x.id) && near(x, m) < 5).sort((a, b) => near(a, m) - near(b, m))[0];
    if (!d) continue;
    pairs++;
    busy.add(m.id).add(d.id);
    const h = home(m.id);
    const k = Math.max(0.01, near(m, h));
    const [ux, uy] = [(h.x - m.x) / k, (h.y - m.y) / k];
    const s = (d.x - m.x) * uy - (d.y - m.y) * ux > 0 ? 1 : -1;
    const go = Math.min(5, k * 0.6);
    const pace = 2.2 + 0.6 * roll(m.seed, end.n);
    const loud = toneOf("d", end) === "glad" ? d : toneOf("o", end) === "glad" ? m : null;
    const [mx, my] = [m.x + ux * go, m.y + uy * go];
    // (It was thrown to him, somebody got a hand in, and he would like to know where the flag is.)
    const flag = end.kind === "inc" && !!end.made && m.id === end.hurt && roll(m.seed, end.n + 41) < 0.6;
    const walk = (who: Fellow, x: number, y: number, ox: number, oy: number): Leg => {
      const way = flag && who === m ? "afFlag" : !loud ? own(who, [["gsPoint", 1], ["gsCall", 1]], 37) : who === loud ? own(who, [["afYap", 1.6], ["gsCall", 0.8], ["gsPoint", 0.6], ["clNoNo", 0.7]], 37) : own(who, WAY.sad, 37);
      return { x, y, lx: ox, ly: oy, pace, when: 0.25 + 0.5 * roll(who.seed, end.n + 3), ...(way ? { way } : {}) };
    };
    const [dx, dy] = [mx + s * uy * 1.5, my - s * ux * 1.5];
    out.set(m.id, [walk(m, mx, my, dx, dy), last(m, toneOf("o", end), QUIET)]);
    out.set(d.id, [walk(d, dx, dy, mx, my), last(d, toneOf("d", end), QUIET)]);
  }
  for (const m of men) {
    if (out.has(m.id)) continue;
    const tone = toneOf(m.side, end);
    // The quarterback is already waving them in.
    if (m.role === "QB") {
      const way = end.td === "o" ? "clPump" : tone === "sad" ? "frArms" : "gsSignal";
      doing.push({ x: m.x, y: m.y, id: way });
      out.set(m.id, [last(m, tone, { way, when: 0.2, there: "gsSignal", pace: 2 + roll(m.seed, end.n) * 0.6 })]);
      continue;
    }
    // (Beaten, a man goes off slowly; whoever is on the grass has nothing to say until he is up.)
    out.set(m.id, [last(m, tone, m.down ? QUIET : {})]);
  }
  return out;
}

/** Between downs, while a play is being picked: where he stands (yards from his own spot), which way he looks, and how far back he comes up from. */
export interface Wait {
  x: number;
  y: number;
  /** What he looks at: the ball, his quarterback, his own bench, or just over the field a little to one side. */
  at: "ball" | "qb" | "bench" | "ahead";
  turn: number;
  back: number;
  /** Changes when he does something else. */
  step: number;
  /** Something with his hands as he does ("" = nothing). */
  say: string;
}
/**
 * Nobody is down in his stance while his play is still being picked: he walks up, stands about near his spot, shifts, looks at whoever has
 * something to say. Never more than a yard from where he lines up, so the snap never waits for him. The same on both phones.
 */
export function waits(m: { seed: number; side: Side; role: string }, n: number, now: number): Wait {
  const beat = 4.5 + (m.seed % 7) * 0.6;
  const step = Math.floor((now + (m.seed % 53) / 6) / beat);
  const r = (k: number) => roll(m.seed, n + step * 97 + k);
  const line = /^(OL|DL)/.test(m.role);
  const own = m.side === "o" ? -1 : 1;
  const look = r(3);
  const at: Wait["at"] = m.role === "QB" ? (look < 0.4 ? "bench" : "ahead") : m.side === "o" ? (look < 0.45 ? "qb" : look < 0.65 ? "bench" : "ahead") : look < 0.5 ? "ball" : look < 0.75 ? "bench" : "ahead";
  const say = r(4) < 0.6 ? "" : m.role === "QB" ? from([["gsSignal", 1], ["gsClap", 1], ["gsPoint", 0.7]], r(5)) : from([["gsClap", 1], ["gsPoint", line ? 0.4 : 1], ["gsCall", 0.6]], r(5));
  return {
    // (A lineman has a man at each elbow.)
    x: (r(1) - 0.5) * (line ? 0.4 : 1.2),
    y: own * (line ? 0.35 + 0.5 * r(2) : 0.7 * r(2)),
    at,
    turn: (r(6) - 0.5) * 1.1,
    back: own * (2.6 + 2.6 * roll(m.seed, n + 9)),
    step,
    say,
  };
}

/** Nobody walks through anybody: how fast each has to give way, and to which side (yards a second). `with` = the one he is meant to be close to. */
export function giveWay(men: readonly { id: string; x: number; y: number; vx: number; vy: number; down: boolean; fixed: boolean; with?: string | undefined; /** Closer still: they are going to touch. */ touch?: boolean | undefined }[]): Map<string, [number, number]> {
  const out = new Map<string, [number, number]>();
  for (let i = 0; i < men.length; i++)
    for (let j = i + 1; j < men.length; j++) {
      const [a, b] = [men[i]!, men[j]!];
      const [dx, dy] = [a.x - b.x, a.y - b.y];
      const room = a.with === b.id || b.with === a.id ? (a.touch ? 0.3 : 0.75) : a.down || b.down ? 1.5 : 1.25;
      if (Math.abs(dx) > room || Math.abs(dy) > room) continue;
      const d = Math.hypot(dx, dy);
      if (d >= room) continue;
      const [ux, uy] = d > 0.05 ? [dx / d, dy / d] : [1, 0];
      const push = (room - d) * 4.5;
      for (const [m, s] of [[a, 1], [b, -1]] as const) {
        if (m.fixed) continue;
        // Round him rather than back from him: to whichever side he is already going.
        const [tx, ty] = [-uy * s, ux * s];
        const side = m.vx * tx + m.vy * ty >= 0 ? 1 : -1;
        const into = Math.max(0, -(m.vx * ux + m.vy * uy) * s);
        const o = out.get(m.id) ?? [0, 0];
        out.set(m.id, [o[0] + ux * s * push + tx * side * into * 0.7, o[1] + uy * s * push + ty * side * into * 0.7]);
      }
    }
  return out;
}
