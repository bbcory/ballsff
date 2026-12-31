/**
 * New look: what of a down is worth seeing again, and how fast. It begins about a second before the throw, or before the runner is through the hole; everything is
 * slow except the long way of a long run, which goes at up to double speed until his last twenty yards. Never longer than eight seconds. Pure; seconds and yards.
 */
export interface Mark {
  /** Seconds into the tape. */
  at: number;
  phase: string;
  /** How far up the field from the line the ball is. */
  y: number;
}
export interface Plan {
  from: number;
  to: number;
  /** How fast it goes at that moment of the tape (1 = as it was). */
  rate: (at: number) => number;
}
/** (With the breath after its last picture that is eight.) */
export const LONGEST = 7.7;
export const SLOW = 0.5;
export const FAST = 2;
/** Before the throw or the hole; the last of the run that is never hurried (yards); and what is still slow after the catch or the hole. */
const [BEFORE, LAST, STILL] = [1, 20, 0.5];

export function planFor(marks: readonly Mark[], ko: number | null): Plan {
  const n = marks.length;
  if (!n) return { from: 0, to: 0, rate: () => SLOW };
  // (Half a second after the whistle is enough.)
  const whistle = marks.findIndex((m) => m.phase === "done"), to = whistle < 0 ? marks[n - 1]!.at : Math.min(marks[n - 1]!.at, marks[whistle]!.at + 0.45), thrown = marks.findIndex((m) => m.phase === "air");
  // (Nobody threw it: he is through where the ball crosses the line. A sack: the last of it.)
  const through = thrown >= 0 ? -1 : marks.findIndex((m) => m.phase === "run" && m.y > 0), key = thrown >= 0 ? thrown : through;
  const from = Math.max(0, ko !== null ? ko - 0.9 : key >= 0 ? marks[key]!.at - BEFORE : to - 2.6);
  // The long way: from a moment after he has it to where the last twenty yards begin.
  const has = thrown >= 0 ? marks.findIndex((m, i) => i > thrown && m.phase !== "air") : through, end = marks[n - 1]!.y;
  let a = to, b = to;
  if (has >= 0) {
    const last = marks.findIndex((m, i) => i >= has && Math.abs(end - m.y) <= LAST);
    a = Math.max(from, marks[has]!.at + STILL);
    b = Math.max(a, last < 0 ? a : marks[last]!.at);
  }
  const way = b - a, rest = to - from - way;
  // Slow all through if that is short enough; else first the long way faster, and only then the rest.
  const left = LONGEST - rest / SLOW, long = way <= 0 ? SLOW : left <= 0 ? FAST : Math.max(SLOW, Math.min(FAST, way / left)), slow = Math.max(SLOW, rest / Math.max(0.5, LONGEST - way / long));
  return { from, to, rate: (at) => (at >= a && at < b ? long : slow) };
}
/** How long it takes to watch (seconds). */
export function lasts(p: Plan): number {
  let t = 0;
  for (let at = p.from; at < p.to; at += p.rate(at) / 60) t += 1 / 60;
  return t;
}
