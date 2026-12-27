/**
 * Park online, a count only: the second phone draws ITS OWN man ahead from its own thumb, with the game's real legs
 * (rebuild/play/air.ts `legs`), and the running phone's word about him comes later. How far off is he drawn when that word
 * comes, and how big is the step by which he is put right?
 *
 *   bun scripts/park/ahead.ts [seconds=600] [accel: 0 = the legs as they are, else yards a second each second] [feel: A, B or C = how they run (play/feel.ts)]
 *
 * The line: a stick moved at step t on the second phone is used by the running phone `up` steps later (a leg, a quarter
 * more or less, two steps in the pipes, one move in twenty sent again six steps later). What the running phone did at
 * step s is known on the second phone `down` steps later. The second phone doesn't know `up` for a move still on its way:
 * it takes the middle of the last eight it has seen come back.
 *
 * Drawn WITHOUT help: the man as the running phone last told. Drawn AHEAD: from the last told man, his own stick played
 * again up to now, each move at the step it is believed to be used.
 * NOT in it: anything the game does to him that his phone can't know yet (a bump from the other man, a catch pulling him).
 */
import { legs, newAir, newMan, setFeel, type Man } from "../../src/lib/rebuild/play/air";
import type { Feel } from "../../src/lib/rebuild/play/feel";
const SECONDS = Number(process.argv[2] ?? 600), ACCEL = Number(process.argv[3] ?? 0), N = SECONDS * 60;
const FEEL = (["A", "B", "C"].includes(process.argv[4] ?? "") ? process.argv[4] : "A") as Feel;
console.log(`feel ${FEEL}`);
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const body = { id: "a", side: "o" as const, tall: 3, x: 26, y: 30, spd: 80, acc: 80, agi: 80, spring: 80, hands: 80, hold: 80 };
const mid = (a: number[], p: number) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))] ?? 0;
const copy = (m: Man): Man => ({ ...m, stick: [...m.stick] as [number, number] });
// The thumb: a new way every 0.2 to 1 s, sometimes right round, sometimes let go.
const thumb: [number, number][] = [];
{
  let s: [number, number] = [0, 1], left = 0, a = 0;
  for (let t = 0; t < N; t++) {
    if (--left <= 0) {
      left = 12 + Math.floor(rnd() * 48);
      const r = rnd();
      a = r < 0.25 ? a + Math.PI : r < 0.6 ? a + (rnd() - 0.5) * Math.PI : rnd() * 2 * Math.PI;
      s = rnd() < 0.12 ? [0, 0] : [Math.sin(a), Math.cos(a)];
    }
    thumb.push(s);
  }
}
for (const ms of [30, 60, 100, 120]) {
  seed = 99 + ms;
  const leg = ms / (1000 / 60);
  // The moves, each with the step the running phone uses it at.
  const moves: { t: number; at: number; s: [number, number] }[] = [];
  let last = -1;
  for (let t = 0; t < N; t++) if (t === 0 || thumb[t] !== thumb[t - 1]) {
    const at = Math.max(last + 1, Math.round(t + leg * (0.75 + rnd() * 0.5) + 2 + (rnd() < 0.05 ? 6 : 0)));
    moves.push({ t, at: (last = at), s: thumb[t]! });
  }
  // The running phone: the man at every step.
  const w = newAir([newMan(body)], { left: 0, right: 53.3, near: 0, far: 120 }), m = w.men[0]!;
  setFeel(w, w.men, FEEL);
  if (ACCEL) m.accel = ACCEL;
  const told: Man[] = [];
  for (let s = 0, k = 0; s < N + 40; s++) {
    while (k < moves.length && moves[k]!.at <= s) m.stick = moves[k++]!.s;
    // (He turns before he runs out of field.)
    w.t += 1 / 60;
    legs(w, m, 1 / 60);
    told.push(copy(m));
  }
  // The second phone, picture by picture.
  const off: number[] = [], plain: number[] = [], pop: number[] = [], late: number[] = [], popS: number[] = [], offS: number[] = [];
  let prev: Man | null = null, soft: [number, number] = [0, 0], wasS: [number, number] | null = null;
  let known = -1, was: [number, number] | null = null, seenUp: number[] = [];
  const w2 = newAir([newMan(body)], { left: 0, right: 53.3, near: 0, far: 120 });
  setFeel(w2, [], FEEL);
  for (let t = 60; t < N; t++) {
    const down = Math.round(leg * (0.75 + rnd() * 0.5) + 1);
    known = Math.max(known, Math.min(t - down, N - 1));
    if (known < 1) continue;
    // What it has seen come back: how long his moves took.
    seenUp = moves.filter((x) => x.at <= known).slice(-8).map((x) => x.at - x.t);
    const up = seenUp.length ? Math.round(seenUp.reduce((a, b) => a + b, 0) / seenUp.length) : Math.round(leg + 2);
    // Ahead: from the man last told, his own stick again, to the step that goes with now (now + up).
    const p = copy(told[known]!), aim = t + up;
    w2.men = [p];
    w2.t = (known + 1) / 60;
    let st = p.stick;
    for (let s = known + 1; s <= aim; s++) {
      for (const x of moves) if (x.at > known && x.t <= t && Math.max(known + 1, x.t + up) === s) st = x.s;
      p.stick = st;
      w2.t += 1 / 60;
      legs(w2, p, 1 / 60);
    }
    // Put right softly: where he would be drawn had nothing new been told, and what is between is let go over a few pictures.
    if (prev) {
      w2.men = [prev];
      prev.stick = thumb[t]!;
      legs(w2, prev, 1 / 60);
      soft = [soft[0] - (p.x - prev.x), soft[1] - (p.y - prev.y)];
    }
    prev = copy(p);
    const truth = told[Math.min(aim, told.length - 1)]!, e: [number, number] = [p.x - truth.x, p.y - truth.y], es: [number, number] = [e[0] + soft[0], e[1] + soft[1]];
    if (wasS) popS.push(Math.hypot(es[0] - wasS[0], es[1] - wasS[1]));
    wasS = es;
    offS.push(Math.hypot(...es));
    soft = [soft[0] * 0.8, soft[1] * 0.8];
    off.push(Math.hypot(...e));
    // Without help he is drawn where he was told: that far behind where his thumb has him.
    plain.push(Math.hypot(told[known]!.x - truth.x, told[known]!.y - truth.y));
    if (was) pop.push(Math.hypot(e[0] - was[0], e[1] - was[1]));
    was = e;
    late.push(aim - known);
  }
  const y = (a: number[]) => `${mid(a, 0.5).toFixed(2)} / ${mid(a, 0.95).toFixed(2)} / ${Math.max(...a).toFixed(2)}`;
  console.log(`${ms} ms each way | his thumb answered after: without help ${Math.round((mid(late, 0.5) * 1000) / 60)} ms, drawn ahead 0 | behind his thumb without help ${y(plain)} yd | drawn ahead, off when the word comes ${y(off)} yd | put right by, in one picture ${y(pop)} yd (middle / 95 in 100 / most) | pictures with a step over 0.1 yd: ${((100 * pop.filter((x) => x > 0.1).length) / pop.length).toFixed(1)}%, over 0.25 yd: ${((100 * pop.filter((x) => x > 0.25).length) / pop.length).toFixed(2)}% | PUT RIGHT SOFTLY (a fifth of what is left each picture): off ${y(offS)} yd, step in one picture ${y(popS)} yd, over 0.1 yd: ${((100 * popS.filter((x) => x > 0.1).length) / popS.length).toFixed(2)}%`);
}
