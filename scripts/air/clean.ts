/** Catching, the three ways a ball may end (Cory, Dec 27): he mistimes it, he wins it, the corner wins it. And how many throws he can get to at a normal run.   bun scripts/air/clean.ts [balls] */
import { makeRng } from "../../src/lib/games/rng";
import { newDrive, twoOnTwo } from "../../src/lib/park/football/two/drive";
import { setParkField } from "../../src/lib/park/field";
import { AirPractice, ONE, oneOnOne, orderOf, type AirMode, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { FIELD_W } from "../../src/lib/rebuild/play/design";
import { nextBall } from "../../src/lib/park/football/one/go";
import { L, play } from "./feel";
import { down, type Who } from "./two";
/** `sd`: how exact his press is (seconds), `off`: how far beside the spot he stands (yards), `sees`: how late he starts. */
const THUMB = { good: { sd: 0.05, off: 0.25, sees: 0.2 }, average: { sd: 0.1, off: 0.6, sees: 0.35 } } as const;
/** The balls of ONE ON ONE as the go throws them (one/go.ts). */
const ORDER1: Throw[] = Array.from({ length: 24 }, (_, i) => nextBall({ balls: Array.from({ length: i % 4 }, () => ({ kind: "missed" })) } as never, Math.floor(i / 4))!.kind);
interface Tally { n: number; caught: number; timing: number; corner: number; tips: number; far: number; other: number; can: number; dive: number; /** Balls for which his jump was in time. */ goodTimed: number; why: Record<string, number> }
const none = (): Tally => ({ n: 0, caught: 0, timing: 0, corner: 0, tips: 0, far: 0, other: 0, can: 0, dive: 0, goodTimed: 0, why: {} });
/** Could he be there at a normal run (a quarter of a second as he runs already, then nine tenths of his best), on his feet or with a jump? */
const reachable = (s: AirPractice) => { const b = s.free.ball!, m = s.wr, air = b.aim.t - s.free.t; return b.needs !== "dive" && Math.hypot(b.aim.x - m.x - m.vx * 0.25, b.aim.y - m.y - m.vy * 0.25) <= m.top * 0.9 * (air - 0.25) + 0.9 && b.aim.x > 1.5 && b.aim.x < FIELD_W - 1.5; };
function end(T: Tally, s: AirPractice, can: boolean, dive: boolean) {
  const e = s.end!, ev = s.free.events.filter((x) => x.startsWith("hands:")), tip = ev.some((x) => /:(bobble|off)$/.test(x)) || (ev.some((x) => /:swat$/.test(x)) && (e.kind === "caught" || e.kind === "saved" || ev.filter((x) => !/nothing/.test(x)).length > 1));
  T.n++; if (e.timed === "good" || e.timed === "perfect") T.goodTimed++; if (can) T.can++; if (dive) T.dive++;
  if (tip) return void (T.tips++, (T.why["tip:" + e.kind] = (T.why["tip:" + e.kind] ?? 0) + 1));
  if (e.kind === "caught" || e.kind === "saved") T.caught++;
  else if (e.kind === "picked" || e.kind === "knocked") (T.corner++, (T.why[`corner, he was ${e.timed}`] = (T.why[`corner, he was ${e.timed}`] ?? 0) + 1));
  else if (e.timed === "early" || e.timed === "late") T.timing++;
  else { const k = `${e.kind}:${e.timed}`; T.why[k] = (T.why[k] ?? 0) + 1; T.other++; }
}
function balls(make: (n: number) => AirPractice, who: keyof typeof THUMB, N: number): Tally {
  const T = none(), P = THUMB[who];
  for (let n = 0; n < N; n++) {
    const r = makeRng(n * 31 + 7), s = make(n), press = 0.27 + r.normal() * P.sd, ox = r.normal() * P.off, oy = r.normal() * P.off - 0.3;
    let up = false, can = false, dive = false, at = 0;
    s.snap();
    for (let i = 0; i < 60 * 14 && !s.end; i++) {
      const m = s.me, b = s.free.ball, W = s.way;
      if (s.flying && b && !b.loose) {
        if (!at) (at = s.t), (can = reachable(s)), (dive = b.needs === "dive");
        const left = b.aim.t - s.free.t, dx = b.aim.x + ox - m.x, dy = b.aim.y + oy * W - m.y, q = Math.hypot(dx, dy), go = Math.min(1, q / Math.max(0.1, left) / m.top + 0.03);
        if (!m.leap && s.t - at > P.sees) s.run(q < 0.12 ? 0 : (dx / q) * go, q < 0.12 ? 0 : (dy / q) * go);
        if (!up && left <= press && (dive || b.aim.z > m.tall * 0.86)) (up = true), s.press(dive ? "dive" : "jump");
      } else s.run(0, s.flying ? 0 : W);
      s.step();
    }
    if (s.end) end(T, s, can, dive);
  }
  return T;
}
const say = (name: string, T: Tally) => { const p = (n: number) => String(Math.round((1000 * n) / T.n) / 10).padStart(5); console.log(name.padEnd(30), `n ${T.n} | caught ${p(T.caught)} | his timing ${p(T.timing)} | corner wins ${p(T.corner)} | TIPS ${p(T.tips)} | other ${p(T.other)} | he can get there ${p(T.can)} (dives ${p(T.dive)}) | in time ${T.goodTimed}, lost to the corner all the same ${T.why["corner, he was good"] ?? 0}`, JSON.stringify(T.why)); };
export type Kind = "one" | "alone" | "two";
export { balls as ball };
export function tally(kind: Kind, who: keyof typeof THUMB, N: number, level = 0.5): Tally {
  if (kind === "one") return balls((n) => oneOnOne({ off: L[0]!, def: L[1]!, play, rng: makeRng(n + 1) }, ORDER1[n % ORDER1.length]!, n % 2 ? 1 : -1, level, "B"), who, N);
  if (kind === "alone") return balls((n) => { const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: ONE.los, rng: makeRng(n + 1) }, "alone" as AirMode, orderOf("alone")[n % orderOf("alone").length]!, n % 2 ? 1 : -1, 0.5, { left: 0, right: FIELD_W, far: ONE.far }); s.feel = "B"; return s; }, who, N);
  const T = none();
  for (let n = 0; n < N; n++) {
    const s = twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(n * 97 + 3) }, { ...newDrive(), n: n % 24, down: 1 + (n % 4) }, "B");
    s.arm = (["calm", "loud", "old", "young"] as const)[n % 4]!;
    let can: boolean | null = null, dive = false, done = false;
    down(s, who as Who, n, (q) => { if (can === null && q.flying && q.free.ball && !q.thrownAway) (can = reachable(q)), (dive = q.free.ball.needs === "dive"); if (q.end && !done && !q.thrownAway && q.wr === q.me) (done = true), end(T, q, !!can, dive); });
  }
  return T;
}
if (import.meta.main) {
  const N = Number(process.argv[2]) || 240;
  setParkField("lot");
  for (const who of ["average", "good"] as const) {
    for (const level of [0.2, 0.6]) say(`one on one ${level} ${who}`, tally("one", who, N, level));
    say(`warm-up, alone ${who}`, tally("alone", who, N));
    say(`two on two, to him ${who}`, tally("two", who, N));
  }
  setParkField(null);
}
