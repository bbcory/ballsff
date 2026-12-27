/**
 * The crowd round the ball (arcade, picture only): bodies are drawn bigger than the rules' distances, so men stood and walked in each other, most of all in the one who lay. Every man
 * keeps a body's width, all the time while somebody runs with it and after he is down: pushed apart only once the tackle had happened they were inside each other already, and a step took too long.
 *
 * Everybody is moved from where he is drawn, a step at a time, so he stays on his side and is never carried across anybody; when there is room again he comes back to his place. A man who is
 * down, or falling, is a line from his head to his feet, now and where it will be in a moment. Two who hold each other in a block move as one. The rules know nothing of it. Pure.
 */
export interface Spot2 {
  x: number;
  y: number;
}
export interface Line2 {
  a: Spot2;
  b: Spot2;
}
export interface Body {
  id: string;
  /** Where he would be drawn without his step aside, and that step as it is now (yards). */
  x: number;
  y: number;
  sx: number;
  sy: number;
  /** He isn't moved: the one with the ball, the two in the tackle, whoever is down, the man on the thumb. */
  still?: boolean;
  /** Down, falling or getting up: his length. Else he is a man who stands. */
  lies?: readonly Line2[] | undefined;
  /** So far from him, if that is more than from another who lies: the two in the tackle have a ring round them. */
  room?: number | undefined;
  /** He may come this near to the one with the ball: the one who is about to bring him down. */
  near?: number | undefined;
  /** The man he is locked up with in a block. */
  holds?: string | undefined;
}
export const CROWD = {
  /** From the middle of a man who stands to the line of one who lies; to another who stands; to one who isn't moved. */
  lying: 1.7, standing: 0.95, runner: 1.5,
  /** The nearest who is after the ball may come so near to him: held off at `runner` he would hang back, and then be on him in one picture as the tackle begins. */
  chase: 1.05,
  /** His step grows and shrinks no faster than this (yards a second), and is never longer. */
  pace: 9, most: 5,
  /** Round the two of the tackle, as in free football (ring.ts): whoever is near steps out and looks at them. */
  ring: 2.1,
  /** Between the two of the tackle and the camera nobody stands: out to the side, so far from the middle of the way, for so many yards from them. */
  gate: 1.9, open: 5,
  /** Somebody lies across his way: round him, by the shorter end, at this pace (yards a second). */
  round: 4.5,
  /** With room again he is back at his place in about so long (seconds). */
  back: 0.7,
  /** The crowd is over (the ball is in the air, a touchdown is being celebrated): everybody walks back to his place, most of it in so long (seconds), never faster than `pace`. */
  home: 0.17,
  /** He is drawn no nearer to a line than this, unless he stands there by the rules (yards). */
  line: 0.4,
  /** While the quarterback still has it: who is nearer to him than this. */
  pocket: 5,
} as const;

export function nearest(l: Line2, p: Spot2): Spot2 {
  const vx = l.b.x - l.a.x, vy = l.b.y - l.a.y, q = vx * vx + vy * vy, k = q > 1e-9 ? Math.max(0, Math.min(1, ((p.x - l.a.x) * vx + (p.y - l.a.y) * vy) / q)) : 0;
  return { x: l.a.x + vx * k, y: l.a.y + vy * k };
}

/** Does he lie between the two, or so near that the straight way brushes him? */
export function between(l: Line2, p: Spot2, q: Spot2): boolean {
  const side = (a: Spot2, b: Spot2, c: Spot2) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (side(l.a, l.b, p) * side(l.a, l.b, q) >= 0) return false;
  // (His line made longer by a body's width at both ends.)
  const len = Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) || 1, ux = ((l.b.x - l.a.x) / len) * CROWD.lying, uy = ((l.b.y - l.a.y) / len) * CROWD.lying;
  return side(p, q, { x: l.a.x - ux, y: l.a.y - uy }) * side(p, q, { x: l.b.x + ux, y: l.b.y + uy }) < 0;
}

/** The field: side lines and end lines. */
export interface Lines {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** His step aside in the next picture once the crowd is over: smaller and smaller, never gone at once. */
export function goHome([sx, sy]: readonly [number, number], dt: number): [number, number] {
  const far = Math.hypot(sx, sy), left = Math.max(far * Math.exp(-dt / CROWD.home), far - CROWD.pace * dt);
  return left < 0.01 ? [0, 0] : [(sx * left) / far, (sy * left) / far];
}

/** Everybody's step aside in the next picture. */
export function keepApart(men: readonly Body[], dt: number, field?: Lines, gate?: { at: Spot2; to: Spot2 } | null): Map<string, [number, number]> {
  const at = men.map((m) => ({ x: m.x + m.sx, y: m.y + m.sy })), by = new Map(men.map((m, i) => [m.id, i])), fade = Math.exp(-dt / CROWD.back);
  const mate = men.map((m) => (m.holds === undefined ? -1 : (by.get(m.holds) ?? -1)));
  men.forEach((m, i) => !m.still && (at[i] = { x: m.x + m.sx * fade, y: m.y + m.sy * fade }));
  const shift = (i: number, dx: number, dy: number) => {
    for (const k of [i, mate[i]!]) if (k >= 0 && !men[k]!.still) (at[k]!.x += dx), (at[k]!.y += dy);
  };
  // (Nobody is pushed over a line; who stands beyond it by the rules may stay there.)
  const box = men.map((m) => field && { x0: Math.min(m.x, field.x0 + CROWD.line), x1: Math.max(m.x, field.x1 - CROWD.line), y0: Math.min(m.y, field.y0 + CROWD.line), y1: Math.max(m.y, field.y1 - CROWD.line) });
  const inside = (i: number, p: Spot2): Spot2 => (box[i] ? { x: Math.max(box[i]!.x0, Math.min(box[i]!.x1, p.x)), y: Math.max(box[i]!.y0, Math.min(box[i]!.y1, p.y)) } : p);
  /** Out of `from`, so far; right on top of it each goes his own way, always the same one. */
  const out = (i: number, from: Spot2, want: number, share: number): void => {
    const dx = at[i]!.x - from.x, dy = at[i]!.y - from.y, d = Math.hypot(dx, dy);
    if (d >= want) return;
    const [ux, uy] = d > 0.04 ? [dx / d, dy / d] : [Math.cos(i * 2.4 + 0.5), Math.sin(i * 2.4 + 0.5)];
    let to = { x: at[i]!.x + ux * (want - d) * share, y: at[i]!.y + uy * (want - d) * share };
    const p = inside(i, to);
    // (Against a line: along it instead, on the side of the other where he is already: behind him or in front, never through him.)
    if (p.x !== to.x) to = inside(i, { x: p.x, y: from.y + (dy < 0 ? -1 : 1) * Math.max(Math.abs(dy), Math.abs(dy) + (Math.sqrt(Math.max(0, want * want - (p.x - from.x) ** 2)) - Math.abs(dy)) * share) });
    else if (p.y !== to.y) to = inside(i, { y: p.y, x: from.x + (dx < 0 ? -1 : 1) * Math.max(Math.abs(dx), Math.abs(dx) + (Math.sqrt(Math.max(0, want * want - (p.y - from.y) ** 2)) - Math.abs(dx)) * share) });
    shift(i, to.x - at[i]!.x, to.y - at[i]!.y);
  };
  // (His place is on the other side of somebody who lies: he walks round, never over. Before the pushes, which then keep him clear of the end he goes by.)
  men.forEach((m, i) => {
    if (m.still) return;
    for (const o of men) {
      const l = o.lies?.[0];
      if (!l || o === m || !between(l, at[i]!, m)) continue;
      const by = (e: Spot2) => Math.hypot(e.x - at[i]!.x, e.y - at[i]!.y) + Math.hypot(e.x - m.x, e.y - m.y), end = by(l.a) < by(l.b) ? l.a : l.b, off = end === l.a ? l.b : l.a, len = Math.hypot(end.x - off.x, end.y - off.y) || 1;
      shift(i, ((end.x - off.x) / len) * CROWD.round * dt, ((end.y - off.y) / len) * CROWD.round * dt);
      break;
    }
  });
  const gx = gate ? gate.to.x - gate.at.x : 0, gy = gate ? gate.to.y - gate.at.y : 0, gl = Math.hypot(gx, gy);
  for (let n = 0; n < 8; n++) {
    men.forEach((m, i) => {
      if (m.still) return;
      // (In the way of the camera: to the side he is on.)
      if (gate && gl > 1 && !m.lies) {
        const px = at[i]!.x - gate.at.x, py = at[i]!.y - gate.at.y, on = (px * gx + py * gy) / gl, off = (px * -gy + py * gx) / gl;
        if (on > 0.5 && on < CROWD.open && Math.abs(off) < CROWD.gate) {
          const go = (off < 0 ? -1 : 1) * (CROWD.gate - Math.abs(off)), to = inside(i, { x: at[i]!.x + (-gy / gl) * go, y: at[i]!.y + (gx / gl) * go });
          shift(i, to.x - at[i]!.x, to.y - at[i]!.y);
        }
      }
      men.forEach((o, k) => {
        if (k === i || k === mate[i]) return;
        if (o.lies) {
          // (From the nearer of the two, where he is and where he will be: from both at once they would only push him to and fro.)
          let from = nearest(o.lies[0]!, at[i]!);
          for (const l of o.lies.slice(1)) {
            const q = nearest(l, at[i]!);
            if (Math.hypot(q.x - at[i]!.x, q.y - at[i]!.y) < Math.hypot(from.x - at[i]!.x, from.y - at[i]!.y)) from = q;
          }
          out(i, from, o.room ?? CROWD.lying, 1);
        }
        else if (o.still) out(i, at[k]!, m.near ?? CROWD.runner, 1);
        else if (k > i) {
          const from = { ...at[k]! };
          out(k, at[i]!, CROWD.standing, 0.5);
          out(i, from, CROWD.standing, 0.5);
        }
      });
    });
  }
  return new Map(
    men.map((m, i): [string, [number, number]] => {
      if (m.still) return [m.id, [m.sx * fade, m.sy * fade]];
      const end = inside(i, at[i]!);
      let [sx, sy] = [end.x - m.x, end.y - m.y];
      const far = Math.hypot(sx, sy);
      if (far > CROWD.most) [sx, sy] = [(sx / far) * CROWD.most, (sy / far) * CROWD.most];
      const step = Math.hypot(sx - m.sx, sy - m.sy), k = step > CROWD.pace * dt ? (CROWD.pace * dt) / step : 1;
      const last = inside(i, { x: m.x + m.sx + (sx - m.sx) * k, y: m.y + m.sy + (sy - m.sy) * k });
      return [m.id, [last.x - m.x, last.y - m.y]];
    }),
  );
}
